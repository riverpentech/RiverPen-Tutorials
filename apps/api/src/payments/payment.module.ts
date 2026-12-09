import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { MpesaService } from './mpesa.service.js';
import { PaymentController } from './payment.controller.js';
import { PaymentsService } from './payments.service.js';

@Module({
  imports: [AuthModule],
  controllers: [PaymentController],
  providers: [MpesaService, PaymentsService],
  exports: [MpesaService, PaymentsService],
})
export class PaymentModule {}
