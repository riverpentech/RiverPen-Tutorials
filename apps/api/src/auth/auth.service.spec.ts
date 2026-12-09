import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { jest } from '@jest/globals';
import { createHash } from 'node:crypto';

import { AuthService } from './auth.service.js';
import { EmailService } from './email.service.js';
import { GoogleOAuthService } from './google-oauth.service.js';
import { DatabaseService } from '../database/db.service.js';

const ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123456';
const REFRESH_SECRET = 'test-refresh-secret-that-is-long-enough-654321';

function createAuthHarness(storedToken: {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null;
}) {
  const lookup = {
    first: jest.fn().mockResolvedValue(storedToken),
  };
  const rotation = {
    where: jest.fn().mockReturnThis(),
    updateAll: jest.fn().mockResolvedValue([
      { ...storedToken, revokedAt: new Date() },
    ]),
  };
  const revokeAll = {
    where: jest.fn().mockReturnThis(),
    updateAll: jest.fn().mockResolvedValue([]),
  };
  const user = {
    id: storedToken.userId,
    email: 'learner@example.com',
    fullName: 'River Pen',
    role: 'STUDENT' as const,
    emailVerified: true,
  };
  const userResult = { first: jest.fn().mockResolvedValue(user) };
  const userQuery = { where: jest.fn().mockReturnValue(userResult) };
  const refreshModel = {
    where: jest.fn((filter: Record<string, unknown>) => {
      if ('tokenHash' in filter) return lookup;
      if ('id' in filter) return rotation;
      return revokeAll;
    }),
    create: jest.fn().mockResolvedValue({}),
  };
  const userModel = {
    select: jest.fn().mockReturnValue(userQuery),
  };
  const transactionContext = {
    orm: { public: { RefreshToken: refreshModel, User: userModel } },
  };
  const database = {
    client: {
      transaction: jest.fn(
        (work: (context: typeof transactionContext) => Promise<unknown>) =>
          work(transactionContext),
      ),
    },
    orm: transactionContext.orm,
  };
  const jwt = {
    verifyAsync: jest.fn().mockResolvedValue({
      sub: storedToken.userId,
      jti: 'refresh-token-id',
      tokenType: 'refresh',
    }),
    signAsync: jest
      .fn()
      .mockImplementation((_payload: unknown, options: { secret: string }) =>
        Promise.resolve(
          options.secret === ACCESS_SECRET ? 'new-access-jwt' : 'new-refresh-jwt',
        ),
      ),
  };
  const config = {
    get: jest.fn((key: string) =>
      key === 'JWT_ACCESS_SECRET' ? ACCESS_SECRET : REFRESH_SECRET,
    ),
  };

  return {
    database,
    jwt,
    config,
    refreshModel,
    rotation,
    revokeAll,
    user,
  };
}

describe('AuthService refresh rotation', () => {
  let module: TestingModule;

  afterEach(async () => {
    await module?.close();
  });

  it('revokes the consumed token and persists only a hash for its replacement', async () => {
    const storedToken = {
      id: 'session-id',
      tokenHash: 'stored-hash',
      userId: 'user-id',
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
    };
    const harness = createAuthHarness(storedToken);

    module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: DatabaseService, useValue: harness.database },
        { provide: JwtService, useValue: harness.jwt },
        { provide: EmailService, useValue: {} },
        { provide: GoogleOAuthService, useValue: {} },
        { provide: ConfigService, useValue: harness.config },
      ],
    }).compile();

    const result = await module.get(AuthService).refresh('presented-refresh-jwt');

    expect(result.user).toEqual(harness.user);
    expect(harness.rotation.updateAll).toHaveBeenCalledWith({
      revokedAt: expect.any(Date),
    });
    expect(harness.refreshModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-id',
        tokenHash: createHash('sha256')
          .update('new-refresh-jwt')
          .digest('hex'),
      }),
    );
    expect(result).not.toHaveProperty('user.passwordHash');
  });

  it('revokes the user’s active sessions when a rotated token is reused', async () => {
    const storedToken = {
      id: 'session-id',
      tokenHash: 'stored-hash',
      userId: 'user-id',
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: new Date(),
    };
    const harness = createAuthHarness(storedToken);

    module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: DatabaseService, useValue: harness.database },
        { provide: JwtService, useValue: harness.jwt },
        { provide: EmailService, useValue: {} },
        { provide: GoogleOAuthService, useValue: {} },
        { provide: ConfigService, useValue: harness.config },
      ],
    }).compile();

    await expect(
      module.get(AuthService).refresh('replayed-refresh-jwt'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(harness.revokeAll.updateAll).toHaveBeenCalledWith({
      revokedAt: expect.any(Date),
    });
    expect(harness.refreshModel.create).not.toHaveBeenCalled();
  });
});
