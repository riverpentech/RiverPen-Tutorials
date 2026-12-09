import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';

import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { MpesaStkDto } from '../learning/dto/mpesa-stk.dto.js';
import { MpesaService } from './mpesa.service.js';
import { ReconcilePaymentDto, RecordRefundDto } from './payments.dto.js';
import { PaymentsService } from './payments.service.js';

@Controller('payments')
export class PaymentController {
  constructor(
    private readonly mpesa: MpesaService,
    private readonly payments: PaymentsService,
  ) {}

  @Get('mpesa/readiness')
  @UseGuards(JwtAuthGuard)
  readiness() {
    return this.mpesa.getReadiness();
  }

  @Post('courses/:courseId/initiate')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(ThrottlerGuard, JwtAuthGuard, RolesGuard)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Roles('STUDENT')
  initiateCoursePayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId') courseId: string,
    @Body() input: MpesaStkDto,
  ) {
    return this.payments.initiateCoursePayment(user, courseId, input);
  }

  @Post('enrolments/:enrolmentId/mpesa/stk-push')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(ThrottlerGuard, JwtAuthGuard, RolesGuard)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Roles('STUDENT')
  startStkPush(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrolmentId') enrolmentId: string,
    @Body() input: MpesaStkDto,
  ) {
    return this.mpesa.startStkPush(user, enrolmentId, input);
  }

  @Post(':paymentId/status')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('STUDENT', 'ADMIN')
  checkStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('paymentId') paymentId: string,
  ) {
    return this.mpesa.checkPaymentStatus(
      paymentId,
      user.role === 'ADMIN' ? undefined : user.id,
    );
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMyPayments(@CurrentUser() user: AuthenticatedUser) {
    return this.payments.getMyPayments(user);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  listPayments(
    @Query('status') status?: string,
    @Query('limit') limit?: string,
  ) {
    return this.payments.listPayments(
      status,
      limit ? Number(limit) : undefined,
    );
  }

  @Get('refunds')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  listRefunds() {
    return this.payments.listRefunds();
  }

  @Post(':paymentId/reconcile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  reconcilePayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('paymentId') paymentId: string,
    @Body() input: ReconcilePaymentDto,
  ) {
    return this.payments.reconcilePayment(user, paymentId, input);
  }

  @Post(':paymentId/refund')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  recordRefund(
    @CurrentUser() user: AuthenticatedUser,
    @Param('paymentId') paymentId: string,
    @Body() input: RecordRefundDto,
  ) {
    return this.payments.recordRefund(user, paymentId, input);
  }

  @Post('mpesa/callback')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  callback(
    @Query('token') token: string | undefined,
    @Body() payload: unknown,
  ) {
    return this.mpesa.handleCallback(token, payload);
  }
}
