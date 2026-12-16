import { ExecutionContext, HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { jest } from '@jest/globals';
import type { Redis } from '@upstash/redis';
import type { Request, Response } from 'express';

import { ACCESS_COOKIE } from '../../auth/auth.constants.js';
import { RateLimitGuard } from './rate-limit.guard.js';
import {
  RATE_LIMIT_KEY,
  SKIP_RATE_LIMIT_KEY,
  type RateLimitOptions,
} from './rate-limit.constants.js';

const ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123456';

function createContext(request: Partial<Request>) {
  const setHeader = jest.fn();
  const res = { setHeader } as unknown as Response;

  const context = {
    switchToHttp: () => ({
      getRequest: () => request as Request,
      getResponse: () => res,
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;

  return { context, res, setHeader };
}

describe('RateLimitGuard', () => {
  let guard: RateLimitGuard;
  let reflector: { getAllAndOverride: jest.Mock };
  let jwt: { verifyAsync: jest.Mock };
  let evalMock: jest.Mock;

  const baseRequest = {
    path: '/api/v1/auth/login',
    method: 'POST',
    headers: {},
    cookies: {},
    ip: '10.0.0.1',
  };

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) };
    jwt = { verifyAsync: jest.fn().mockRejectedValue(new Error('invalid')) };
    evalMock = jest.fn().mockResolvedValue([50, 100]);
    const config = {
      get: jest.fn((key: string) =>
        key === 'JWT_ACCESS_SECRET' ? ACCESS_SECRET : undefined,
      ),
    } as unknown as ConfigService;

    guard = new RateLimitGuard(
      reflector as unknown as Reflector,
      config,
      jwt as unknown as JwtService,
      { eval: evalMock } as unknown as Redis,
    );
  });

  it('allows a request under the limit and sets rate limit headers', async () => {
    const { context, setHeader } = createContext(baseRequest);

    await expect(guard.canActivate(context)).resolves.toBe(true);

    const keys = evalMock.mock.calls[0][1] as string[];
    expect(keys[0]).toContain('ip:10.0.0.1');
    expect(setHeader).toHaveBeenCalledWith('X-RateLimit-Limit', '100');
    expect(setHeader).toHaveBeenCalledWith('X-RateLimit-Remaining', '50');
    expect(setHeader).toHaveBeenCalledWith(
      'X-RateLimit-Reset',
      expect.any(String),
    );
  });

  it('throws 429 with Retry-After when the limit is exceeded', async () => {
    evalMock.mockResolvedValue([-1, 100]);
    const { context, setHeader } = createContext(baseRequest);

    const error = await guard.canActivate(context).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(429);
    expect(setHeader).toHaveBeenCalledWith(
      'Retry-After',
      expect.any(String),
    );
    expect(setHeader).toHaveBeenCalledWith('X-RateLimit-Remaining', '0');
  });

  it('skips health and favicon paths', async () => {
    for (const path of ['/api/v1/health', '/health', '/favicon.ico']) {
      const { context } = createContext({ ...baseRequest, path });
      await expect(guard.canActivate(context)).resolves.toBe(true);
    }
    expect(evalMock).not.toHaveBeenCalled();
  });

  it('skips routes marked with SkipRateLimit', async () => {
    reflector.getAllAndOverride.mockImplementation((key: unknown) =>
      key === SKIP_RATE_LIMIT_KEY ? true : undefined,
    );
    const { context } = createContext(baseRequest);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(evalMock).not.toHaveBeenCalled();
  });

  it('uses the per-route override from RateLimit metadata', async () => {
    const override: RateLimitOptions = { limit: 5, window: '60 s' };
    reflector.getAllAndOverride.mockImplementation((key: unknown) =>
      key === RATE_LIMIT_KEY ? override : undefined,
    );
    const { context } = createContext(baseRequest);

    await guard.canActivate(context);

    const args = evalMock.mock.calls[0][2] as number[];
    expect(args[0]).toBe(5);
  });

  it('uses separate counter namespaces per limit/window config', async () => {
    const { context } = createContext(baseRequest);
    await guard.canActivate(context);
    const defaultKey = (evalMock.mock.calls[0][1] as string[])[0];

    evalMock.mockClear();
    reflector.getAllAndOverride.mockImplementation((key: unknown) =>
      key === RATE_LIMIT_KEY ? { limit: 5, window: '60 s' } : undefined,
    );
    await guard.canActivate(context);
    const overrideKey = (evalMock.mock.calls[0][1] as string[])[0];

    expect(defaultKey).not.toBe(overrideKey);
    expect(defaultKey).toContain('100:60 s');
    expect(overrideKey).toContain('5:60 s');
  });

  it('fails open when the rate limiter errors', async () => {
    evalMock.mockRejectedValue(new Error('redis down'));
    const { context } = createContext(baseRequest);

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('prefers the first x-forwarded-for entry over req.ip', async () => {
    const { context } = createContext({
      ...baseRequest,
      headers: { 'x-forwarded-for': '203.0.113.9, 70.41.3.18' },
      ip: '10.0.0.1',
    });

    await guard.canActivate(context);

    const keys = evalMock.mock.calls[0][1] as string[];
    expect(keys[0]).toContain('ip:203.0.113.9');
  });

  it('falls back to x-real-ip when x-forwarded-for is absent', async () => {
    const { context } = createContext({
      ...baseRequest,
      headers: { 'x-real-ip': '198.51.100.7' },
    });

    await guard.canActivate(context);

    const keys = evalMock.mock.calls[0][1] as string[];
    expect(keys[0]).toContain('ip:198.51.100.7');
  });

  it('identifies authenticated users by verified token subject', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: 'user-123', tokenType: 'access' });
    const { context } = createContext({
      ...baseRequest,
      cookies: { [ACCESS_COOKIE]: 'valid-token' },
    });

    await guard.canActivate(context);

    const keys = evalMock.mock.calls[0][1] as string[];
    expect(keys[0]).toContain('user:user-123');
  });

  it('falls back to IP when the access token is invalid', async () => {
    jwt.verifyAsync.mockRejectedValue(new Error('bad signature'));
    const { context } = createContext({
      ...baseRequest,
      cookies: { [ACCESS_COOKIE]: 'forged-token' },
      headers: { 'x-forwarded-for': '192.0.2.4' },
    });

    await guard.canActivate(context);

    const keys = evalMock.mock.calls[0][1] as string[];
    expect(keys[0]).toContain('ip:192.0.2.4');
  });
});
