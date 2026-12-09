import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Request } from 'express';

import { ACCESS_COOKIE } from './auth.constants.js';
import { getRequiredSecret } from './auth.config.js';
import type { AccessTokenPayload, AuthenticatedUser } from './auth.types.js';
import { DatabaseService } from '../database/db.service.js';

function isAccessPayload(value: unknown): value is AccessTokenPayload {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const payload = value as Record<string, unknown>;

  return (
    typeof payload.sub === 'string' &&
    typeof payload.sid === 'string' &&
    payload.tokenType === 'access' &&
    (payload.role === 'STUDENT' ||
      payload.role === 'INSTRUCTOR' ||
      payload.role === 'ADMIN')
  );
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly database: DatabaseService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (request: Request): string | null =>
          request?.cookies?.[ACCESS_COOKIE] ?? null,
      ]),
      ignoreExpiration: false,
      secretOrKey: getRequiredSecret(config, 'JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: unknown): Promise<AuthenticatedUser> {
    if (!isAccessPayload(payload)) {
      throw new UnauthorizedException({
        code: 'INVALID_ACCESS_TOKEN',
        message: 'Your session is invalid. Please sign in again.',
      });
    }

    const [session, user] = await Promise.all([
      this.database.orm.public.RefreshToken
        .select('id', 'userId', 'expiresAt', 'revokedAt')
        .where({ id: payload.sid })
        .first(),
      this.database.orm.public.User
      .select('id', 'email', 'fullName', 'role', 'emailVerified', 'accountStatus')
      .where({ id: payload.sub })
      .first(),
    ]);

    if (
      !session ||
      session.userId !== payload.sub ||
      session.revokedAt ||
      session.expiresAt.getTime() <= Date.now() ||
      !user ||
      !user.emailVerified ||
      user.accountStatus === 'SUSPENDED' ||
      user.accountStatus === 'DEACTIVATED'
    ) {
      throw new UnauthorizedException({
        code: 'INVALID_ACCESS_TOKEN',
        message: 'Your session is no longer valid.',
      });
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      emailVerified: user.emailVerified,
    };
  }
}
