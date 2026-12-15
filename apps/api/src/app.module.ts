import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/db.module.js';
import { HealthModule } from './health/health.module.js';
import { AuthModule } from './auth/auth.module.js';
import { APP_GUARD } from '@nestjs/core';
import { LearningModule } from './learning/learning.module.js';
import { PaymentModule } from './payments/payment.module.js';
import { FilesModule } from './files/files.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { AssessmentsModule } from './assessments/assessments.module.js';
import { AssignmentsModule } from './assignments/assignments.module.js';
import { EngagementModule } from './engagement/engagement.module.js';
import { InstructorsModule } from './instructors/instructors.module.js';
import { AdminModule } from './admin/admin.module.js';
import { CookieOriginGuard } from './common/guards/cookie-origin.guard.js';
import { RateLimitModule } from './common/rate-limit/rate-limit.module.js';
import { CloudinaryModule } from './common/cloudinary/cloudinary.module.js';
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    DatabaseModule,
    HealthModule,
    AuthModule,
    LearningModule,
    PaymentModule,
    FilesModule,
    CatalogModule,
    AssessmentsModule,
    AssignmentsModule,
    EngagementModule,
    InstructorsModule,
    AdminModule,
    RateLimitModule,
    CloudinaryModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: CookieOriginGuard },
  ],
})
export class AppModule {}
