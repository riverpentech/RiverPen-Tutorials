import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { Redis } from '@upstash/redis';

import { RateLimitGuard } from './rate-limit.guard.js';
import { UPSTASH_REDIS } from './rate-limit.constants.js';

@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [
    {
      provide: UPSTASH_REDIS,
      inject: [ConfigService],
      useFactory: (config: ConfigService): Redis => {
        const url = config.get<string>('UPSTASH_REDIS_REST_URL');
        const token = config.get<string>('UPSTASH_REDIS_REST_TOKEN');

        if (!url || !token) {
          throw new Error(
            'UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be configured for rate limiting.',
          );
        }

        return new Redis({ url, token });
      },
    },
    { provide: APP_GUARD, useClass: RateLimitGuard },
  ],
  exports: [UPSTASH_REDIS],
})
export class RateLimitModule {}
