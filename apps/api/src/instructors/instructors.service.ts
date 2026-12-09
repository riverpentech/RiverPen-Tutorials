import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { AuthenticatedUser } from '../auth/auth.types.js';
import { DatabaseService } from '../database/db.service.js';
import type {
  SubmitInstructorApplicationDto,
  UpdateMyProfileDto,
} from './instructors.dto.js';

@Injectable()
export class InstructorsService {
  constructor(private readonly database: DatabaseService) {}

  async getMyApplication(user: AuthenticatedUser) {
    const [actor, application] = await Promise.all([
      this.database.orm.public.User.select(
        'id',
        'email',
        'fullName',
        'role',
        'phone',
        'headline',
        'bio',
        'expertise',
        'avatarUrl',
      )
        .where({ id: user.id })
        .first(),
      this.database.orm.public.InstructorApplication.where({
        userId: user.id,
      })
        .orderBy((app) => app.updatedAt.desc())
        .first(),
    ]);

    return {
      actor,
      application,
      isInstructor:
        user.role === 'INSTRUCTOR' || user.role === 'ADMIN',
    };
  }

  async submitApplication(
    user: AuthenticatedUser,
    input: SubmitInstructorApplicationDto,
  ) {
    if (user.role === 'INSTRUCTOR' || user.role === 'ADMIN') {
      throw new BadRequestException('You are already an instructor.');
    }

    const existing =
      await this.database.orm.public.InstructorApplication.where({
        userId: user.id,
      })
        .orderBy((app) => app.updatedAt.desc())
        .first();

    if (
      existing &&
      (existing.status === 'PENDING' ||
        existing.status === 'UNDER_REVIEW' ||
        existing.status === 'APPROVED')
    ) {
      throw new BadRequestException(
        'You already have an active or approved instructor application.',
      );
    }

    const application = existing
      ? await this.database.orm.public.InstructorApplication.where({
          id: existing.id,
        }).update({
          fullName: input.fullName.trim(),
          phone: input.phone.trim(),
          expertise: input.expertise.trim(),
          bio: input.bio.trim(),
          qualifications: input.qualifications?.trim() ?? null,
          certifications: input.certifications?.trim() ?? null,
          experienceYears: input.experienceYears ?? 0,
          photoUrl: input.photoUrl?.trim() ?? null,
          documentUris: JSON.stringify(input.documentUris ?? []),
          status: 'PENDING',
          reviewNote: null,
        })
      : await this.database.orm.public.InstructorApplication.create({
          userId: user.id,
          fullName: input.fullName.trim(),
          phone: input.phone.trim(),
          expertise: input.expertise.trim(),
          bio: input.bio.trim(),
          qualifications: input.qualifications?.trim() || null,
          certifications: input.certifications?.trim() || null,
          experienceYears: input.experienceYears ?? 0,
          photoUrl: input.photoUrl?.trim() || null,
          documentUris: JSON.stringify(input.documentUris ?? []),
          status: 'PENDING',
        });

    await this.database.orm.public.AuditLog.create({
      actorId: user.id,
      actorEmail: user.email,
      action: 'INSTRUCTOR_APPLIED',
      entityType: 'InstructorApplication',
      entityId: application?.id ?? user.id,
      summary: `${user.email} applied to become an instructor`,
    });

    return application;
  }

  async updateMyProfile(user: AuthenticatedUser, input: UpdateMyProfileDto) {
    return this.database.orm.public.User.where({ id: user.id }).update({
      ...(input.fullName !== undefined
        ? { fullName: input.fullName.trim() }
        : {}),
      ...(input.headline !== undefined
        ? { headline: input.headline.trim() || null }
        : {}),
      ...(input.bio !== undefined ? { bio: input.bio.trim() || null } : {}),
      ...(input.phone !== undefined
        ? { phone: input.phone.trim() || null }
        : {}),
      ...(input.avatarUrl !== undefined
        ? { avatarUrl: input.avatarUrl.trim() || null }
        : {}),
    });
  }

  async getCourseLearners(user: AuthenticatedUser, courseId: string) {
    if (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN') {
      throw new ForbiddenException('Instructor access is required.');
    }

    const course = await this.database.orm.public.Course.select(
      'id',
      'title',
      'instructorId',
    )
      .where({ id: courseId })
      .first();
    if (!course) {
      throw new NotFoundException('Course not found.');
    }
    if (user.role !== 'ADMIN' && course.instructorId !== user.id) {
      throw new ForbiddenException('You do not own this course.');
    }

    const enrolments = await this.database.orm.public.Enrolment.where({
      courseId,
    })
      .orderBy((e) => e.updatedAt.desc())
      .all();

    return Promise.all(
      enrolments.map(async (enrolment) => {
        const [learner, completedRows] = await Promise.all([
          this.database.orm.public.User.select('id', 'fullName', 'email')
            .where({ id: enrolment.learnerId })
            .first(),
          this.database.orm.public.LessonProgress.select('id')
            .where({
              enrolmentId: enrolment.id,
              completed: true,
            })
            .all(),
        ]);
        return {
          ...enrolment,
          learner,
          completedCount: completedRows.length,
        };
      }),
    );
  }

  async getInstructorAnalytics(user: AuthenticatedUser, courseId?: string) {
    if (user.role !== 'INSTRUCTOR' && user.role !== 'ADMIN') {
      throw new ForbiddenException('Instructor access is required.');
    }

    const courses =
      user.role === 'ADMIN' && courseId
        ? await this.database.orm.public.Course.where({ id: courseId }).all()
        : await this.database.orm.public.Course.where({
            instructorId: user.id,
            ...(courseId ? { id: courseId } : {}),
          }).all();

    const courseIds = new Set(courses.map((c) => c.id));
    if (courseIds.size === 0) {
      return {
        rows: [],
        totals: {
          learners: 0,
          active: 0,
          completed: 0,
          revenue: 0,
          averageProgress: 0,
        },
      };
    }

    const [allEnrolments, allPayments] = await Promise.all([
      this.database.orm.public.Enrolment.all(),
      this.database.orm.public.Payment.where({ status: 'SUCCESSFUL' }).all(),
    ]);

    const enrolments = allEnrolments.filter((e) => courseIds.has(e.courseId));
    const payments = allPayments.filter((p) => courseIds.has(p.courseId));

    const rows = courses.map((course) => {
      const courseEnrolments = enrolments.filter(
        (e) =>
          e.courseId === course.id &&
          (e.status === 'ACTIVE' || e.status === 'COMPLETED'),
      );
      const active = courseEnrolments.filter(
        (e) => e.status === 'ACTIVE',
      ).length;
      const completed = courseEnrolments.filter(
        (e) => e.status === 'COMPLETED',
      ).length;
      const learners = courseEnrolments.length;
      const revenue = payments
        .filter((p) => p.courseId === course.id)
        .reduce((sum, p) => sum + p.amount, 0);
      return {
        courseId: course.id,
        title: course.title,
        rating: course.rating,
        reviewCount: course.reviewCount,
        learners,
        active,
        completed,
        completionRate: learners ? Math.round((completed / learners) * 100) : 0,
        revenue,
      };
    });

    const validEnrolments = enrolments.filter(
      (e) => e.status === 'ACTIVE' || e.status === 'COMPLETED',
    );
    const totalProgress = validEnrolments.reduce(
      (sum, e) => sum + e.progressPercent,
      0,
    );

    return {
      rows,
      totals: {
        learners: rows.reduce((sum, r) => sum + r.learners, 0),
        active: rows.reduce((sum, r) => sum + r.active, 0),
        completed: rows.reduce((sum, r) => sum + r.completed, 0),
        revenue: rows.reduce((sum, r) => sum + r.revenue, 0),
        averageProgress: validEnrolments.length
          ? Math.round(totalProgress / validEnrolments.length)
          : 0,
      },
    };
  }
}
