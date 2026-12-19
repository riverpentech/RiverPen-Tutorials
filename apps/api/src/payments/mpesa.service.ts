import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';

import type { AuthenticatedUser } from '../auth/auth.types.js';
import { DatabaseService } from '../database/db.service.js';
import type { MpesaStkDto } from '../learning/dto/mpesa-stk.dto.js';

interface MpesaConfig {
  environment: 'sandbox' | 'production';
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  passkey: string;
  callbackUrl: string;
  callbackToken: string;
}

interface MpesaCallbackItem {
  Name?: unknown;
  Value?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/^\+/, '');
  return digits.startsWith('0') ? `254${digits.slice(1)}` : digits;
}

function constantTimeEquals(actual: string, expected: string): boolean {
  const actualBytes = Buffer.from(actual);
  const expectedBytes = Buffer.from(expected);
  return (
    actualBytes.length === expectedBytes.length &&
    timingSafeEqual(actualBytes, expectedBytes)
  );
}

@Injectable()
export class MpesaService {
  private readonly logger = new Logger(MpesaService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly config: ConfigService,
  ) {}

  async startStkPush(
    user: AuthenticatedUser,
    enrolmentId: string,
    input: MpesaStkDto,
  ) {
    if (user.role !== 'STUDENT') {
      throw new ForbiddenException('Student access is required.');
    }

    const config = this.getConfig();
    const enrolment = await this.database.orm.public.Enrolment.select(
      'id',
      'learnerId',
      'courseId',
      'status',
      'paymentRequired',
    )
      .where({ id: enrolmentId, learnerId: user.id })
      .first();
    if (!enrolment || enrolment.status !== 'PENDING_PAYMENT') {
      throw new NotFoundException('Pending course enrolment not found.');
    }
    if (!enrolment.paymentRequired) {
      throw new BadRequestException('This course does not require payment.');
    }

    const course = await this.database.orm.public.Course.select(
      'id',
      'title',
      'price',
      'currency',
    )
      .where({ id: enrolment.courseId })
      .first();
    if (!course || course.price < 1 || course.currency !== 'KES') {
      throw new BadRequestException(
        'M-Pesa checkout is available only for courses priced in KES.',
      );
    }

    const existing = await this.database.orm.public.Payment.where({
      enrolmentId,
      status: 'PENDING',
    })
      .orderBy((payment) => payment.createdAt.desc())
      .first();
    if (
      existing &&
      Date.now() - existing.createdAt.getTime() < 10 * 60 * 1000
    ) {
      throw new BadRequestException(
        'A payment request is already being processed for this enrolment.',
      );
    }

    const phoneNumber = normalizePhone(input.phoneNumber);
    const accessToken = await this.accessToken(config);
    const callbackUrl = this.callbackUrl(config);
    const payment = await this.database.orm.public.Payment.create({
      learnerId: user.id,
      courseId: course.id,
      enrolmentId,
      provider: 'MPESA',
      status: 'PENDING',
      amount: course.price,
      currency: course.currency,
      phoneNumber,
    });

    const timestamp = this.mpesaTimestamp();
    let stkResponse: Response;
    let stkBody: unknown;
    try {
      stkResponse = await fetch(
        `${this.apiBase(config)}/mpesa/stkpush/v1/processrequest`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            BusinessShortCode: config.shortcode,
            Password: Buffer.from(
              `${config.shortcode}${config.passkey}${timestamp}`,
            ).toString('base64'),
            Timestamp: timestamp,
            TransactionType: 'CustomerPayBillOnline',
            Amount: course.price,
            PartyA: phoneNumber,
            PartyB: config.shortcode,
            PhoneNumber: phoneNumber,
            CallBackURL: callbackUrl,
            AccountReference: course.id.slice(0, 12),
            TransactionDesc: `Course ${course.title}`.slice(0, 20),
          }),
        },
      );
      stkBody = await stkResponse.json().catch(() => null);
    } catch (error) {
      this.logger.warn(
        `M-Pesa STK request failed before a response: ${error instanceof Error ? error.message : String(error)}`,
      );
      await this.database.orm.public.Payment.where({
        id: payment.id,
        status: 'PENDING',
      }).update({
        status: 'FAILED',
        resultDescription: 'M-Pesa request could not be completed.',
      });
      throw new ServiceUnavailableException(
        'M-Pesa could not start the payment request. Please try again.',
      );
    }
    if (
      !stkResponse.ok ||
      !isRecord(stkBody) ||
      stkBody['ResponseCode'] !== '0'
    ) {
      this.logger.warn(
        `M-Pesa STK request was rejected (HTTP ${stkResponse.status}).`,
      );
      await this.database.orm.public.Payment.where({
        id: payment.id,
        status: 'PENDING',
      }).update({
        status: 'FAILED',
        resultDescription: 'M-Pesa rejected the payment request.',
      });
      throw new ServiceUnavailableException(
        'M-Pesa could not start the payment request. Please try again.',
      );
    }

    const checkoutRequestId = stkBody['CheckoutRequestID'];
    const merchantRequestId = stkBody['MerchantRequestID'];
    if (
      typeof checkoutRequestId !== 'string' ||
      typeof merchantRequestId !== 'string'
    ) {
      await this.database.orm.public.Payment.where({
        id: payment.id,
        status: 'PENDING',
      }).update({
        status: 'FAILED',
        resultDescription: 'M-Pesa returned an incomplete payment response.',
      });
      throw new ServiceUnavailableException(
        'M-Pesa returned an incomplete payment response.',
      );
    }

    await this.database.orm.public.Payment.where({ id: payment.id }).update({
      checkoutRequestId,
      merchantRequestId,
    });

    return {
      paymentId: payment.id,
      checkoutRequestId,
      message: 'Payment request sent. Approve the prompt on your phone.',
    };
  }

  async handleCallback(token: string | undefined, payload: unknown) {
    const config = this.getConfig();
    if (!token || !constantTimeEquals(token, config.callbackToken)) {
      throw new ForbiddenException('Invalid payment callback credentials.');
    }

    const callback = this.readCallback(payload);
    const payment = await this.database.orm.public.Payment.where({
      checkoutRequestId: callback.checkoutRequestId,
    }).first();
    if (!payment || payment.merchantRequestId !== callback.merchantRequestId) {
      throw new NotFoundException('Payment request not found.');
    }
    if (payment.status !== 'PENDING') {
      return { accepted: true };
    }

    if (callback.resultCode !== 0) {
      await this.database.orm.public.Payment.where({
        id: payment.id,
        status: 'PENDING',
      }).update({
        status: 'FAILED',
        resultCode: callback.resultCode,
        resultDescription: callback.resultDescription,
      });
      return { accepted: true };
    }

    if (
      callback.amount !== payment.amount ||
      callback.phoneNumber !== payment.phoneNumber ||
      !callback.receiptNumber
    ) {
      this.logger.warn(
        `M-Pesa callback details did not match payment ${payment.id}.`,
      );
      throw new BadRequestException('Payment callback details did not match.');
    }

    if (!payment.checkoutRequestId) {
      this.logger.warn(
        `M-Pesa callback for payment ${payment.id} has no checkout request ID.`,
      );
      throw new BadRequestException('Payment callback is missing a checkout reference.');
    }

    const verified = await this.verifyStkTransaction(
      config,
      callback.checkoutRequestId,
    );
    if (!verified) {
      this.logger.warn(
        `M-Pesa did not confirm payment ${payment.id}.`,
      );
      return { accepted: true, verified: false };
    }

    await this.activatePayment(payment.id, {
      receiptNumber: callback.receiptNumber,
      resultCode: callback.resultCode,
      resultDescription: callback.resultDescription,
    });
    return { accepted: true, verified: true };
  }

  getReadiness() {
    try {
      const config = this.getConfig();
      return {
        configured: true,
        environment: config.environment,
        message: 'M-Pesa checkout is ready.',
      };
    } catch {
      return {
        configured: false,
        environment: null,
        message: 'M-Pesa credentials are not configured on the API.',
      };
    }
  }

  async checkPaymentStatus(paymentId: string, learnerId?: string) {
    const payment = await this.database.orm.public.Payment.where({
      id: paymentId,
      ...(learnerId ? { learnerId } : {}),
    }).first();
    if (!payment) {
      throw new BadRequestException('Payment not found.');
    }

    if (payment.status !== 'PENDING' || !payment.checkoutRequestId) {
      return payment;
    }

    try {
      const config = this.getConfig();
      const verified = await this.verifyStkTransaction(
        config,
        payment.checkoutRequestId,
      );
      if (verified) {
        await this.activatePayment(payment.id, {
          receiptNumber: payment.receiptNumber || payment.checkoutRequestId,
          resultCode: 0,
          resultDescription: 'Confirmed via M-Pesa status query.',
        });
      }
    } catch {
      // If Daraja query is temporarily unavailable or still pending, return current DB state.
    }

    return (
      (await this.database.orm.public.Payment.where({
        id: payment.id,
      }).first()) ?? payment
    );
  }

  private async verifyStkTransaction(
    config: MpesaConfig,
    checkoutRequestId: string,
  ): Promise<boolean> {
    const accessToken = await this.accessToken(config);
    const timestamp = this.mpesaTimestamp();
    const verifyResponse = await fetch(
      `${this.apiBase(config)}/mpesa/stkpushquery/v1/query`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          BusinessShortCode: config.shortcode,
          Password: Buffer.from(
            `${config.shortcode}${config.passkey}${timestamp}`,
          ).toString('base64'),
          Timestamp: timestamp,
          CheckoutRequestID: checkoutRequestId,
        }),
      },
    );
    const verifyBody: unknown = await verifyResponse.json().catch(() => null);
    return (
      verifyResponse.ok &&
      isRecord(verifyBody) &&
      String(verifyBody['ResultCode']) === '0'
    );
  }

  private async activatePayment(
    paymentId: string,
    result: {
      receiptNumber: string;
      resultCode: number;
      resultDescription: string;
    },
  ): Promise<void> {
    const now = new Date();
    await this.database.client.transaction(async (tx) => {
      const payment = await tx.orm.public.Payment.where({
        id: paymentId,
        status: 'PENDING',
      }).first();
      if (!payment) {
        return;
      }

      const updated = await tx.orm.public.Payment.where({
        id: paymentId,
        status: 'PENDING',
      }).update({
        status: 'SUCCESSFUL',
        receiptNumber: result.receiptNumber,
        resultCode: result.resultCode,
        resultDescription: result.resultDescription,
        verifiedAt: now,
      });
      if (!updated) {
        return;
      }

      if (payment.enrolmentId) {
        const enrolment = await tx.orm.public.Enrolment.where({
          id: payment.enrolmentId,
          status: 'PENDING_PAYMENT',
        }).first();
        if (enrolment) {
          await tx.orm.public.Enrolment.where({
            id: enrolment.id,
            status: 'PENDING_PAYMENT',
          }).update({
            status: 'ACTIVE',
            amountPaid: payment.amount,
            enrolledAt: now,
            lastActivityAt: now,
          });
          const user = await tx.orm.public.User.select('email')
            .where({ id: payment.learnerId })
            .first();
          const course = await tx.orm.public.Course.select('title', 'slug')
            .where({ id: payment.courseId })
            .first();
          if (user && course) {
            await tx.orm.public.Notification.create({
              userId: payment.learnerId,
              title: 'Payment confirmed',
              body: `Your payment for ${course.title} was confirmed. You can start learning now.`,
              type: 'PAYMENT',
              link: `/courses/${course.slug || payment.courseId}`,
            });
            await tx.orm.public.AuditLog.create({
              actorId: payment.learnerId,
              actorEmail: user.email,
              action: 'MPESA_PAYMENT_CONFIRMED',
              entityType: 'Payment',
              entityId: payment.id,
              summary: `M-Pesa payment confirmed for ${course.title}.`,
            });
          }
        }
      }
    });
  }

  private readCallback(payload: unknown): {
    checkoutRequestId: string;
    merchantRequestId: string;
    resultCode: number;
    resultDescription: string;
    amount: number | null;
    phoneNumber: string | null;
    receiptNumber: string | null;
  } {
    if (!isRecord(payload) || !isRecord(payload['Body'])) {
      throw new BadRequestException('Invalid M-Pesa callback payload.');
    }
    const stkCallback = payload['Body']['stkCallback'];
    if (!isRecord(stkCallback)) {
      throw new BadRequestException('Invalid M-Pesa callback payload.');
    }

    const checkoutRequestId = stkCallback['CheckoutRequestID'];
    const merchantRequestId = stkCallback['MerchantRequestID'];
    const resultCode = stkCallback['ResultCode'];
    if (
      typeof checkoutRequestId !== 'string' ||
      typeof merchantRequestId !== 'string' ||
      typeof resultCode !== 'number'
    ) {
      throw new BadRequestException('Invalid M-Pesa callback identifiers.');
    }

    let amount: number | null = null;
    let phoneNumber: string | null = null;
    let receiptNumber: string | null = null;
    const metadata = stkCallback['CallbackMetadata'];
    if (isRecord(metadata) && Array.isArray(metadata['Item'])) {
      for (const rawItem of metadata['Item'] as MpesaCallbackItem[]) {
        if (!isRecord(rawItem) || typeof rawItem['Name'] !== 'string') {
          continue;
        }
        if (
          rawItem['Name'] === 'Amount' &&
          typeof rawItem['Value'] === 'number'
        ) {
          amount = rawItem['Value'];
        } else if (
          rawItem['Name'] === 'MpesaReceiptNumber' &&
          typeof rawItem['Value'] === 'string'
        ) {
          receiptNumber = rawItem['Value'];
        } else if (
          rawItem['Name'] === 'PhoneNumber' &&
          (typeof rawItem['Value'] === 'number' ||
            typeof rawItem['Value'] === 'string')
        ) {
          phoneNumber = normalizePhone(String(rawItem['Value']));
        }
      }
    }

    return {
      checkoutRequestId,
      merchantRequestId,
      resultCode,
      resultDescription:
        typeof stkCallback['ResultDesc'] === 'string'
          ? stkCallback['ResultDesc'].slice(0, 500)
          : 'M-Pesa callback received.',
      amount,
      phoneNumber,
      receiptNumber,
    };
  }

  private async accessToken(config: MpesaConfig): Promise<string> {
    const credentials = Buffer.from(
      `${config.consumerKey}:${config.consumerSecret}`,
    ).toString('base64');
    const response = await fetch(
      `${this.apiBase(config)}/oauth/v1/generate?grant_type=client_credentials`,
      { headers: { Authorization: `Basic ${credentials}` } },
    );
    const body: unknown = await response.json().catch(() => null);
    if (
      !response.ok ||
      !isRecord(body) ||
      typeof body['access_token'] !== 'string'
    ) {
      this.logger.warn(
        `M-Pesa OAuth request failed (HTTP ${response.status}).`,
      );
      throw new ServiceUnavailableException(
        'M-Pesa is temporarily unavailable. Please try again later.',
      );
    }
    return body['access_token'];
  }

  private getConfig(): MpesaConfig {
    const values = {
      environment: this.config.get<string>('MPESA_ENV'),
      consumerKey: this.config.get<string>('MPESA_CONSUMER_KEY'),
      consumerSecret: this.config.get<string>('MPESA_CONSUMER_SECRET'),
      shortcode: this.config.get<string>('MPESA_SHORTCODE'),
      passkey: this.config.get<string>('MPESA_PASSKEY'),
      callbackUrl: this.config.get<string>('MPESA_CALLBACK_URL'),
      callbackToken: this.config.get<string>('MPESA_CALLBACK_TOKEN'),
    };
    if (
      (values.environment !== 'sandbox' &&
        values.environment !== 'production') ||
      !values.consumerKey ||
      !values.consumerSecret ||
      !values.shortcode ||
      !values.passkey ||
      !values.callbackUrl ||
      !values.callbackToken ||
      values.callbackToken.length < 32
    ) {
      throw new ServiceUnavailableException(
        'M-Pesa checkout is not configured on the API.',
      );
    }

    return {
      environment: values.environment,
      consumerKey: values.consumerKey,
      consumerSecret: values.consumerSecret,
      shortcode: values.shortcode,
      passkey: values.passkey,
      callbackUrl: values.callbackUrl,
      callbackToken: values.callbackToken,
    };
  }

  private apiBase(config: MpesaConfig): string {
    return config.environment === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke';
  }

  private callbackUrl(config: MpesaConfig): string {
    const url = new URL(config.callbackUrl);
    if (process.env.NODE_ENV === 'production' && url.protocol !== 'https:') {
      throw new ServiceUnavailableException(
        'Production M-Pesa callbacks require an HTTPS URL.',
      );
    }
    url.searchParams.set('token', config.callbackToken);
    return url.toString();
  }

  private mpesaTimestamp(): string {
    const date = new Date(Date.now() + 3 * 60 * 60 * 1000);
    const twoDigits = (value: number) => String(value).padStart(2, '0');
    return (
      `${date.getUTCFullYear()}` +
      `${twoDigits(date.getUTCMonth() + 1)}` +
      `${twoDigits(date.getUTCDate())}` +
      `${twoDigits(date.getUTCHours())}` +
      `${twoDigits(date.getUTCMinutes())}` +
      `${twoDigits(date.getUTCSeconds())}`
    );
  }
}
