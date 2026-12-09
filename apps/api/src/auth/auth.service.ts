import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash, randomBytes, randomUUID } from 'node:crypto';

import {
  PASSWORD_RESET_TOKEN_TTL_MS,
  REFRESH_TOKEN_TTL_MS,
  VERIFICATION_TOKEN_TTL_MS,
} from './auth.constants.js';
import { getRequiredSecret } from './auth.config.js';
import { EmailDeliveryError, EmailService } from './email.service.js';
import {
  GoogleOAuthService,
  type GoogleAuthStartInput,
} from './google-oauth.service.js';
import type {
  AccessTokenPayload,
  AuthenticatedUser,
  AuthSession,
  RefreshTokenPayload,
} from './auth.types.js';
import { DatabaseService } from '../database/db.service.js';
import type { RegisterDto } from './dto/register.dto.js';

const EMAIL_IN_USE = {
  code: 'EMAIL_IN_USE',
  message: 'An account with this email already exists.',
};

const VERIFICATION_SENT_MESSAGE =
  'If an eligible account exists, we sent a verification link.';
const PASSWORD_RESET_SENT_MESSAGE =
  'If an account exists for this email, password reset instructions have been sent.';

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function createOneTimeToken(): string {
  return randomBytes(32).toString('base64url');
}

function isJwtValidationError(error: unknown): boolean {
  return (
    error instanceof Error &&
    ['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError'].includes(
      error.name,
    )
  );
}

function isUniqueEmailError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const candidate = error as {
    sqlState?: unknown;
    constraint?: unknown;
    cause?: unknown;
  };

  if (
    candidate.sqlState === '23505' &&
    candidate.constraint === 'User_email_key'
  ) {
    return true;
  }

  return candidate.cause !== undefined && isUniqueEmailError(candidate.cause);
}

function toAuthenticatedUser(user: {
  id: string;
  email: string;
  fullName: string;
  role: AuthenticatedUser['role'];
  emailVerified: boolean;
}): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    emailVerified: user.emailVerified,
  };
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly accessSecret: string;
  private readonly refreshSecret: string;

  constructor(
    private readonly database: DatabaseService,
    private readonly jwt: JwtService,
    private readonly email: EmailService,
    config: ConfigService,
    private readonly googleOAuth: GoogleOAuthService,
  ) {
    this.accessSecret = getRequiredSecret(config, 'JWT_ACCESS_SECRET');
    this.refreshSecret = getRequiredSecret(config, 'JWT_REFRESH_SECRET');

    if (this.accessSecret === this.refreshSecret) {
      throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ.');
    }
  }

  async register(input: RegisterDto): Promise<{ message: string }> {
    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
    });
    const token = createOneTimeToken();
    const now = new Date();

    let registration: {
      user: AuthenticatedUser;
      email: string;
    };

    try {
      registration = await this.database.client.transaction(async (tx) => {
        const existing = await tx.orm.public.User
          .select('id')
          .where({ email: input.email })
          .first();

        if (existing) {
          throw new ConflictException(EMAIL_IN_USE);
        }

        const user = await tx.orm.public.User
          .select('id', 'email', 'fullName', 'role', 'emailVerified')
          .create({
            email: input.email,
            passwordHash,
            fullName: input.fullName,
            role: 'STUDENT',
            emailVerified: false,
            termsAcceptedAt: now,
          });

        await tx.orm.public.VerificationToken.create({
          tokenHash: hashToken(token),
          userId: user.id,
          expiresAt: new Date(now.getTime() + VERIFICATION_TOKEN_TTL_MS),
        });

        return { user: toAuthenticatedUser(user), email: user.email };
      });
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }

      if (isUniqueEmailError(error)) {
        throw new ConflictException(EMAIL_IN_USE);
      }

      throw error;
    }

    try {
      await this.email.sendVerificationEmail(registration.email, token);
    } catch (error) {
      if (error instanceof EmailDeliveryError) {
        throw new ServiceUnavailableException({
          code: 'VERIFICATION_EMAIL_FAILED',
          message:
            'Your account was created, but the verification email could not be sent. Request a new verification link before signing in.',
        });
      }

      throw error;
    }

    return {
      message: 'Account created. Check your email to verify your address.',
    };
  }

  async verifyEmail(token: string): Promise<AuthSession> {
    const now = new Date();
    const tokenHash = hashToken(token);

    const result = await this.database.client.transaction(async (tx) => {
      const verification = await tx.orm.public.VerificationToken
        .where({ tokenHash })
        .first();

      if (
        !verification ||
        verification.usedAt ||
        verification.expiresAt.getTime() <= now.getTime()
      ) {
        return null;
      }

      const consumed = await tx.orm.public.VerificationToken
        .where({ id: verification.id })
        .where((row) => row.usedAt.isNull())
        .where((row) => row.expiresAt.gt(now))
        .updateAll({ usedAt: now });

      if (consumed.length === 0) {
        return null;
      }

      const user = await tx.orm.public.User
        .select('id', 'email', 'fullName', 'role', 'emailVerified')
        .where({ id: verification.userId })
        .first();

      if (!user) {
        return null;
      }

      const verifiedUsers = await tx.orm.public.User
        .where({ id: user.id })
        .updateAll({ emailVerified: true });

      if (verifiedUsers.length === 0) {
        return null;
      }

      return this.createSession(tx, {
        ...user,
        emailVerified: true,
      });
    });

    if (!result) {
      throw new UnauthorizedException({
        code: 'INVALID_VERIFICATION_TOKEN',
        message: 'This verification link is invalid or has expired.',
      });
    }

    return result;
  }

  async login(email: string, password: string): Promise<AuthSession> {
    const user = await this.database.orm.public.User
      .select('id', 'email', 'passwordHash', 'fullName', 'role', 'emailVerified', 'accountStatus')
      .where({ email })
      .first();

    if (!user || !(await argon2.verify(user.passwordHash, password))) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Email or password is incorrect.',
      });
    }

    if (
      user.accountStatus === 'SUSPENDED' ||
      user.accountStatus === 'DEACTIVATED'
    ) {
      throw new ForbiddenException({
        code: 'ACCOUNT_SUSPENDED',
        message: 'This account is suspended or deactivated.',
      });
    }

    if (!user.emailVerified) {
      throw new ForbiddenException({
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Verify your email address before signing in.',
      });
    }

    return this.database.client.transaction((tx) =>
      this.createSession(tx, user),
    );
  }

  beginGoogleLogin(input: GoogleAuthStartInput): {
    authorizationUrl: string;
    stateCookie: string;
  } {
    return this.googleOAuth.createAuthorizationRequest(input);
  }

  async completeGoogleLogin(
    code: string,
    state: string,
    stateCookie: string | undefined,
  ): Promise<{ session: AuthSession; redirectTo: string }> {
    const identity = await this.googleOAuth.verifyAuthorization(
      code,
      state,
      stateCookie,
    );
    const passwordHash =
      identity.flow === 'signup'
        ? await argon2.hash(createOneTimeToken(), { type: argon2.argon2id })
        : undefined;

    try {
      const session = await this.database.client.transaction(async (tx) => {
        let user = await tx.orm.public.User
          .select('id', 'email', 'fullName', 'role', 'emailVerified')
          .where({ email: identity.email })
          .first();

        if (!user) {
          if (
            identity.flow !== 'signup' ||
            !identity.acceptedTerms ||
            !passwordHash
          ) {
            throw new UnauthorizedException({
              code: 'GOOGLE_ACCOUNT_NOT_FOUND',
              message:
                'No account exists for this Google address. Create an account first.',
            });
          }

          user = await tx.orm.public.User
            .select('id', 'email', 'fullName', 'role', 'emailVerified')
            .create({
              email: identity.email,
              passwordHash,
              fullName: identity.fullName,
              role: 'STUDENT',
              emailVerified: true,
              termsAcceptedAt: new Date(),
            });
        } else if (!user.emailVerified) {
          const now = new Date();
          const verifiedUsers = await tx.orm.public.User
            .where({ id: user.id })
            .updateAll({ emailVerified: true });

          if (verifiedUsers.length === 0) {
            throw new UnauthorizedException({
              code: 'GOOGLE_ACCOUNT_NOT_FOUND',
              message: 'This account could not be verified. Please try again.',
            });
          }

          await tx.orm.public.VerificationToken
            .where({ userId: user.id })
            .where((row) => row.usedAt.isNull())
            .updateAll({ usedAt: now });
          user = { ...user, emailVerified: true };
        }

        return this.createSession(tx, user);
      });

      return { session, redirectTo: identity.nextPath };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      if (isUniqueEmailError(error)) {
        throw new ConflictException({
          code: 'GOOGLE_ACCOUNT_ALREADY_CREATED',
          message:
            'An account was created for this Google address. Please try signing in again.',
        });
      }

      throw error;
    }
  }

  async refresh(rawToken: string | undefined): Promise<AuthSession> {
    if (!rawToken) {
      throw this.invalidRefreshToken();
    }

    let payload: RefreshTokenPayload;

    try {
      const verified = await this.jwt.verifyAsync<RefreshTokenPayload>(
        rawToken,
        { secret: this.refreshSecret },
      );

      if (
        typeof verified.sub !== 'string' ||
        typeof verified.jti !== 'string' ||
        verified.tokenType !== 'refresh'
      ) {
        throw this.invalidRefreshToken();
      }

      payload = verified;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      if (isJwtValidationError(error)) {
        throw this.invalidRefreshToken();
      }

      throw error;
    }

    const now = new Date();
    const tokenHash = hashToken(rawToken);
    const result = await this.database.client.transaction(async (tx) => {
      const stored = await tx.orm.public.RefreshToken
        .where({ tokenHash })
        .first();

      if (!stored) {
        return null;
      }

      if (stored.revokedAt) {
        await this.revokeActiveSessions(tx, stored.userId, now);
        return null;
      }

      if (stored.expiresAt.getTime() <= now.getTime()) {
        return null;
      }

      const rotated = await tx.orm.public.RefreshToken
        .where({ id: stored.id })
        .where((row) => row.revokedAt.isNull())
        .where((row) => row.expiresAt.gt(now))
        .updateAll({ revokedAt: now });

      if (rotated.length === 0) {
        await this.revokeActiveSessions(tx, stored.userId, now);
        return null;
      }

      const user = await tx.orm.public.User
        .select('id', 'email', 'fullName', 'role', 'emailVerified')
        .where({ id: payload.sub })
        .first();

      if (!user || !user.emailVerified || user.id !== stored.userId) {
        return null;
      }

      return this.createSession(tx, user);
    });

    if (!result) {
      throw this.invalidRefreshToken();
    }

    return result;
  }

  async logout(
    rawRefreshToken: string | undefined,
    rawAccessToken: string | undefined,
  ): Promise<void> {
    const now = new Date();

    if (rawRefreshToken) {
      await this.database.orm.public.RefreshToken
        .where({ tokenHash: hashToken(rawRefreshToken) })
        .where((row) => row.revokedAt.isNull())
        .updateAll({ revokedAt: now });
    }

    if (!rawAccessToken) {
      return;
    }

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(rawAccessToken, {
        secret: this.accessSecret,
      });
    } catch (error) {
      if (isJwtValidationError(error)) {
        return;
      }
      throw error;
    }

    if (
      typeof payload.sub !== 'string' ||
      typeof payload.sid !== 'string' ||
      payload.tokenType !== 'access'
    ) {
      return;
    }

    await this.database.orm.public.RefreshToken
      .where({ id: payload.sid, userId: payload.sub })
      .where((row) => row.revokedAt.isNull())
      .updateAll({ revokedAt: now });
  }

  async forgotPassword(email: string): Promise<{ message: string }> {
    const user = await this.database.orm.public.User
      .select('id', 'email')
      .where({ email })
      .first();

    if (!user) {
      return { message: PASSWORD_RESET_SENT_MESSAGE };
    }

    const token = createOneTimeToken();
    const now = new Date();

    await this.database.client.transaction(async (tx) => {
      await tx.orm.public.PasswordResetToken
        .where({ userId: user.id })
        .where((row) => row.usedAt.isNull())
        .updateAll({ usedAt: now });

      await tx.orm.public.PasswordResetToken.create({
        tokenHash: hashToken(token),
        userId: user.id,
        expiresAt: new Date(now.getTime() + PASSWORD_RESET_TOKEN_TTL_MS),
      });
    });

    try {
      await this.email.sendPasswordResetEmail(user.email, token);
    } catch (error) {
      if (!(error instanceof EmailDeliveryError)) {
        throw error;
      }

      this.logger.error('A password reset email could not be delivered.');
    }

    return { message: PASSWORD_RESET_SENT_MESSAGE };
  }

  async resetPassword(
    token: string,
    password: string,
  ): Promise<{ message: string }> {
    const tokenHash = hashToken(token);
    const initial = await this.database.orm.public.PasswordResetToken
      .where({ tokenHash })
      .first();

    if (
      !initial ||
      initial.usedAt ||
      initial.expiresAt.getTime() <= Date.now()
    ) {
      throw this.invalidResetToken();
    }

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });
    const now = new Date();

    const reset = await this.database.client.transaction(async (tx) => {
      const current = await tx.orm.public.PasswordResetToken
        .where({ id: initial.id })
        .first();

      if (
        !current ||
        current.usedAt ||
        current.expiresAt.getTime() <= now.getTime()
      ) {
        return false;
      }

      const consumed = await tx.orm.public.PasswordResetToken
        .where({ id: current.id })
        .where((row) => row.usedAt.isNull())
        .where((row) => row.expiresAt.gt(now))
        .updateAll({ usedAt: now });

      if (consumed.length === 0) {
        return false;
      }

      const updatedUsers = await tx.orm.public.User
        .where({ id: current.userId })
        .updateAll({ passwordHash });

      if (updatedUsers.length === 0) {
        return false;
      }

      await this.revokeActiveSessions(tx, current.userId, now);
      return true;
    });

    if (!reset) {
      throw this.invalidResetToken();
    }

    return { message: 'Your password has been reset. Sign in with your new password.' };
  }

  async resendVerification(email: string): Promise<{ message: string }> {
    const user = await this.database.orm.public.User
      .select('id', 'email', 'emailVerified')
      .where({ email })
      .first();

    if (!user || user.emailVerified) {
      return { message: VERIFICATION_SENT_MESSAGE };
    }

    const token = createOneTimeToken();
    const now = new Date();

    await this.database.client.transaction(async (tx) => {
      await tx.orm.public.VerificationToken
        .where({ userId: user.id })
        .where((row) => row.usedAt.isNull())
        .updateAll({ usedAt: now });

      await tx.orm.public.VerificationToken.create({
        tokenHash: hashToken(token),
        userId: user.id,
        expiresAt: new Date(now.getTime() + VERIFICATION_TOKEN_TTL_MS),
      });
    });

    try {
      await this.email.sendVerificationEmail(user.email, token);
    } catch (error) {
      if (!(error instanceof EmailDeliveryError)) {
        throw error;
      }

      this.logger.error('A verification email could not be delivered.');
    }

    return { message: VERIFICATION_SENT_MESSAGE };
  }

  private async createSession(
    tx: Parameters<Parameters<DatabaseService['client']['transaction']>[0]>[0],
    user: {
      id: string;
      email: string;
      fullName: string;
      role: AuthenticatedUser['role'];
      emailVerified: boolean;
    },
  ): Promise<AuthSession> {
    const refreshExpiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
    const sessionId = randomUUID();
    const accessPayload: AccessTokenPayload = {
      sub: user.id,
      sid: sessionId,
      role: user.role,
      tokenType: 'access',
    };
    const refreshPayload: RefreshTokenPayload = {
      sub: user.id,
      jti: randomUUID(),
      tokenType: 'refresh',
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(accessPayload, {
        secret: this.accessSecret,
        expiresIn: '15m',
      }),
      this.jwt.signAsync(refreshPayload, {
        secret: this.refreshSecret,
        expiresIn: '7d',
      }),
    ]);

    await tx.orm.public.RefreshToken.create({
      id: sessionId,
      tokenHash: hashToken(refreshToken),
      userId: user.id,
      expiresAt: refreshExpiresAt,
    });

    return {
      user: toAuthenticatedUser(user),
      accessToken,
      refreshToken,
    };
  }

  private async revokeActiveSessions(
    tx: Parameters<Parameters<DatabaseService['client']['transaction']>[0]>[0],
    userId: string,
    revokedAt: Date,
  ): Promise<void> {
    await tx.orm.public.RefreshToken
      .where({ userId })
      .where((row) => row.revokedAt.isNull())
      .updateAll({ revokedAt });
  }

  private invalidRefreshToken(): UnauthorizedException {
    return new UnauthorizedException({
      code: 'INVALID_REFRESH_TOKEN',
      message: 'Your session has expired. Please sign in again.',
    });
  }

  private invalidResetToken(): UnauthorizedException {
    return new UnauthorizedException({
      code: 'INVALID_RESET_TOKEN',
      message: 'This password reset link is invalid or has expired.',
    });
  }
}
