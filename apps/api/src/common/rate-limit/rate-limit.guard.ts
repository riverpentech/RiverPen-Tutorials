import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { Ratelimit } from '@upstash/ratelimit';
import type { Redis } from '@upstash/redis';
import type { Request, Response } from 'express';

import { ACCESS_COOKIE } from '../../auth/auth.constants.js';
import { getRequiredSecret } from '../../auth/auth.config.js';
import {
  DEFAULT_RATE_LIMIT,
  RATE_LIMIT_KEY,
  RATE_LIMIT_KEY_PREFIX,
  RATE_LIMIT_TIMEOUT_MS,
  SKIP_RATE_LIMIT_KEY,
  UPSTASH_REDIS,
  type RateLimitOptions,
} from './rate-limit.constants.js';

const SKIP_PATHS = new Set(['/health', '/api/v1/health', '/favicon.ico']);

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly logger = new Logger(RateLimitGuard.name);
  private readonly limiters = new Map<string, Ratelimit>();
  private readonly accessSecret: string;

  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
    @Inject(UPSTASH_REDIS) private readonly redis: Redis,
  ) {
    this.accessSecret = getRequiredSecret(config, 'JWT_ACCESS_SECRET');
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();

    if (SKIP_PATHS.has(request.path)) {
      return true;
    }

    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skip) {
      return true;
    }

    const options =
      this.reflector.getAllAndOverride<RateLimitOptions>(RATE_LIMIT_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? DEFAULT_RATE_LIMIT;

    const identifier = await this.getIdentifier(request);
    const limiter = this.getLimiter(options);

    let result;
    try {
      result = await limiter.limit(identifier);
    } catch (error) {
      this.logger.warn(
        `Rate limit check failed, allowing request: ${error instanceof Error ? error.message : String(error)}`,
      );
      return true;
    }

    const resetSeconds = Math.ceil(result.reset / 1000);
    response.setHeader('X-RateLimit-Limit', String(result.limit));
    response.setHeader('X-RateLimit-Remaining', String(result.remaining));
    response.setHeader('X-RateLimit-Reset', String(resetSeconds));

    if (!result.success) {
      const retryAfter = Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
      response.setHeader('Retry-After', String(retryAfter));
      throw new HttpException(
        {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please try again later.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }

  private getLimiter(options: RateLimitOptions): Ratelimit {
    const key = `${options.limit}:${options.window}`;
    let limiter = this.limiters.get(key);
    if (!limiter) {
      limiter = new Ratelimit({
        redis: this.redis,
        limiter: Ratelimit.slidingWindow(options.limit, options.window),
        // Each limit/window pair gets its own counter namespace; otherwise
        // every route would share a single sliding window per identifier.
        prefix: `${RATE_LIMIT_KEY_PREFIX}${options.limit}:${options.window}:`,
        timeout: RATE_LIMIT_TIMEOUT_MS,
        analytics: false,
      });
      this.limiters.set(key, limiter);
    }
    return limiter;
  }

  private async getIdentifier(request: Request): Promise<string> {
    const userId = await this.getUserId(request);
    if (userId) {
      return `user:${userId}`;
    }

    const forwardedFor = request.headers['x-forwarded-for'];
    const clientIp =
      (typeof forwardedFor === 'string' ? forwardedFor.split(',')[0]?.trim() : undefined) ??
      request.headers['x-real-ip']?.toString().split(',')[0]?.trim() ??
      request.ip;

    return `ip:${clientIp ?? 'unknown'}`;
  }

  private async getUserId(request: Request): Promise<string | null> {
    const token = request.cookies?.[ACCESS_COOKIE];
    if (typeof token !== 'string' || !token) {
      return null;
    }

    try {
      const payload = await this.jwt.verifyAsync<Record<string, unknown>>(token, {
        secret: this.accessSecret,
      });
      return typeof payload?.sub === 'string' && payload.sub ? payload.sub : null;
    } catch {
      return null;
    }
  }
}
