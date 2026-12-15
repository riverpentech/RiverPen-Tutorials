import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { AuthenticatedUser } from '../auth/auth.types.js';
import { DatabaseService } from '../database/db.service.js';
import type { MpesaStkDto } from '../learning/dto/mpesa-stk.dto.js';
import { MpesaService } from './mpesa.service.js';
import type { ReconcilePaymentDto, RecordRefundDto } from './payments.dto.js';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly mpesa: MpesaService,
  ) {}

  async initiateCoursePayment(
    user: AuthenticatedUser,
    courseId: string,
    input: MpesaStkDto,
  ) {
    const course = await this.database.orm.public.Course.select(
      'id',
      'title',
      'price',
      'currency',
      'status',
    )
      .where({ id: courseId })
      .first();
    if (!course || course.status !== 'PUBLISHED') {
      throw new NotFoundException('This course is not open for enrolment.');
    }
    if (course.price <= 0) {
      throw new BadRequestException(
        'This course is free — use the free enrolment action.',
      );
    }

    let enrolment = await this.database.orm.public.Enrolment.where({
      learnerId: user.id,
      courseId: course.id,
    }).first();

    if (
      enrolment &&
      (enrolment.status === 'ACTIVE' || enrolment.status === 'COMPLETED')
    ) {
      throw new ConflictException('You are already enrolled in this course.');
    }

    if (!enrolment) {
      enrolment = await this.database.orm.public.Enrolment.create({
        learnerId: user.id,
        courseId: course.id,
        status: 'PENDING_PAYMENT',
        paymentRequired: true,
        amountPaid: 0,
        currency: course.currency,
        progressPercent: 0,
        lessonsCompleted: 0,
      });
    } else if (enrolment.status !== 'PENDING_PAYMENT') {
      enrolment = await this.database.orm.public.Enrolment.where({
        id: enrolment.id,
      }).update({
        status: 'PENDING_PAYMENT',
        paymentRequired: true,
      });
    }

    if (!enrolment) {
      throw new ConflictException('Could not prepare pending enrolment.');
    }

    const existingPending = await this.database.orm.public.Payment.where({
      enrolmentId: enrolment.id,
      status: 'PENDING',
    })
      .orderBy((p) => p.createdAt.desc())
      .first();

    if (
      existingPending &&
      Date.now() - existingPending.createdAt.getTime() < 10 * 60 * 1000
    ) {
      return {
        paymentId: existingPending.id,
        checkoutRequestId: existingPending.checkoutRequestId,
        reused: true,
        message: 'A recent M-Pesa prompt is already active for this course.',
      };
    }

    const result = await this.mpesa.startStkPush(user, enrolment.id, input);
    return {
      ...result,
      reused: false,
    };
  }

  async getMyPayments(user: AuthenticatedUser) {
    const payments = await this.database.orm.public.Payment.where({
      learnerId: user.id,
    })
      .orderBy((p) => p.createdAt.desc())
      .limit(100)
      .all();

    const courses = await this.database.orm.public.Course.select(
      'id',
      'title',
      'slug',
    ).all();
    const courseById = new Map(courses.map((c) => [c.id, c]));

    return payments.map((payment) => ({
      ...payment,
      course: courseById.get(payment.courseId) ?? null,
    }));
  }

  async listPayments(status?: string, limit = 50) {
    const all = await this.database.orm.public.Payment.orderBy((p) =>
      p.createdAt.desc(),
    )
      .limit(200)
      .all();

    const filtered =
      status && status !== 'all'
        ? all.filter((p) => p.status === status)
        : all;

    const [courses, users] = await Promise.all([
      this.database.orm.public.Course.select('id', 'title', 'slug').all(),
      this.database.orm.public.User.select('id', 'fullName', 'email').all(),
    ]);
    const courseById = new Map(courses.map((c) => [c.id, c]));
    const userById = new Map(users.map((u) => [u.id, u]));

    const capped = filtered.slice(0, Math.min(Math.max(limit, 1), 100));

    return {
      items: capped.map((p) => ({
        ...p,
        course: courseById.get(p.courseId) ?? null,
        learner: userById.get(p.learnerId) ?? null,
      })),
      totals: {
        totalVolume: all
          .filter((p) => p.status === 'SUCCESSFUL')
          .reduce((sum, p) => sum + p.amount, 0),
        successful: all.filter((p) => p.status === 'SUCCESSFUL').length,
        pending: all.filter((p) => p.status === 'PENDING').length,
        failed: all.filter((p) => p.status === 'FAILED').length,
      },
    };
  }

  async reconcilePayment(
    admin: AuthenticatedUser,
    paymentId: string,
    input: ReconcilePaymentDto,
  ) {
    const payment = await this.database.orm.public.Payment.where({
      id: paymentId,
    }).first();
    if (!payment) {
      throw new NotFoundException('Payment not found.');
    }

    const now = new Date();
    const updated = await this.database.client.transaction(async (tx) => {
      const saved = await tx.orm.public.Payment.where({
        id: payment.id,
      }).update({
        status: input.status,
        receiptNumber: input.receiptNumber?.trim() || payment.receiptNumber,
        resultDescription:
          input.note?.trim() ||
          `Reconciled to ${input.status} by ${admin.email}`,
        ...(input.status === 'SUCCESSFUL' ? { verifiedAt: now } : {}),
      });

      if (input.status === 'SUCCESSFUL' && payment.enrolmentId) {
        await tx.orm.public.Enrolment.where({
          id: payment.enrolmentId,
          status: 'PENDING_PAYMENT',
        }).update({
          status: 'ACTIVE',
          amountPaid: payment.amount,
          enrolledAt: now,
          lastActivityAt: now,
        });
      }

      await tx.orm.public.AuditLog.create({
        actorId: admin.id,
        actorEmail: admin.email,
        action: 'PAYMENT_RECONCILED',
        entityType: 'Payment',
        entityId: payment.id,
        summary: `Reconciled payment ${payment.id} to ${input.status}`,
      });

      return saved;
    });

    return updated;
  }

  async recordRefund(
    admin: AuthenticatedUser,
    paymentId: string,
    input: RecordRefundDto,
  ) {
    const payment = await this.database.orm.public.Payment.where({
      id: paymentId,
    }).first();
    if (!payment) {
      throw new NotFoundException('Payment not found.');
    }
    if (payment.status !== 'SUCCESSFUL') {
      throw new BadRequestException(
        'Only successful payments can be refunded.',
      );
    }
    if (input.amount > payment.amount) {
      throw new BadRequestException(
        'Refund amount cannot exceed payment amount.',
      );
    }

    return this.database.client.transaction(async (tx) => {
      const refund = await tx.orm.public.PaymentRefund.create({
        paymentId: payment.id,
        enrolmentId: payment.enrolmentId,
        learnerId: payment.learnerId,
        courseId: payment.courseId,
        amount: input.amount,
        currency: payment.currency,
        reason: input.reason.trim(),
        receiptNumber: input.receiptNumber?.trim() || null,
        processedBy: admin.id,
      });

      if (payment.enrolmentId) {
        await tx.orm.public.Enrolment.where({
          id: payment.enrolmentId,
        }).update({
          status: 'REFUNDED',
        });
      }

      await tx.orm.public.Notification.create({
        userId: payment.learnerId,
        title: 'Payment refunded',
        body: `A refund of ${payment.currency} ${input.amount} has been recorded for your payment.`,
        type: 'PAYMENT_REFUNDED',
        link: '/payments',
      });

      await tx.orm.public.AuditLog.create({
        actorId: admin.id,
        actorEmail: admin.email,
        action: 'PAYMENT_REFUNDED',
        entityType: 'PaymentRefund',
        entityId: refund.id,
        summary: `Recorded refund of ${payment.currency} ${input.amount} for payment ${payment.id}`,
      });

      return refund;
    });
  }

  async listRefunds() {
    const refunds = await this.database.orm.public.PaymentRefund.orderBy((r) =>
      r.createdAt.desc(),
    )
      .limit(100)
      .all();

    const [courses, users] = await Promise.all([
      this.database.orm.public.Course.select('id', 'title').all(),
      this.database.orm.public.User.select('id', 'fullName', 'email').all(),
    ]);
    const courseById = new Map(courses.map((c) => [c.id, c]));
    const userById = new Map(users.map((u) => [u.id, u]));

    return refunds.map((refund) => ({
      ...refund,
      course: courseById.get(refund.courseId) ?? null,
      learner: userById.get(refund.learnerId) ?? null,
    }));
  }
}
