import type { Duration } from '@upstash/ratelimit';

export const RATE_LIMIT_KEY = 'rateLimit:config';
export const SKIP_RATE_LIMIT_KEY = 'rateLimit:skip';

export const UPSTASH_REDIS = 'UPSTASH_REDIS_CLIENT';

export interface RateLimitOptions {
  limit: number;
  window: Duration;
}

export const DEFAULT_RATE_LIMIT: RateLimitOptions = {
  limit: 100,
  window: '60 s',
};

export const RATE_LIMIT_TIMEOUT_MS = 2_000;

export const RATE_LIMIT_KEY_PREFIX = `rl:${process.env.NODE_ENV ?? 'development'}:`;
