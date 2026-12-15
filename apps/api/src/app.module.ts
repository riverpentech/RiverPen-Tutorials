import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/db.module.js';
import { HealthModule } from './health/health.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ThrottlerModule } from '@nestjs/throttler';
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
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 100,
        getTracker: async (request) => {
          const forwardedFor = request.headers?.['x-forwarded-for'];
          if (typeof forwardedFor === 'string') {
            const clientIp = forwardedFor.split(',')[0]?.trim();
            if (clientIp) {
              return clientIp;
            }
          }

          return String(request.ip ?? 'unknown');
        },
      },
    ]),
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: CookieOriginGuard },
  ],
})
export class AppModule {}
