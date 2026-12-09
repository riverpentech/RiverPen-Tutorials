import {
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

import { getFrontendOrigin } from './auth.config.js';
import { GOOGLE_OAUTH_STATE_TTL_MS } from './auth.constants.js';

export type GoogleAuthFlow = 'login' | 'signup';

export interface GoogleAuthStartInput {
  flow: GoogleAuthFlow;
  acceptedTerms: boolean;
  next?: string;
}

interface GoogleStatePayload {
  state: string;
  nonce: string;
  flow: GoogleAuthFlow;
  acceptedTerms: boolean;
  nextPath: string;
  expiresAt: number;
}

export interface GoogleIdentity {
  email: string;
  fullName: string;
  flow: GoogleAuthFlow;
  acceptedTerms: boolean;
  nextPath: string;
}

function getSafeNextPath(next: string | undefined): string {
  if (!next?.startsWith('/')) {
    return '/dashboard';
  }

  try {
    const target = new URL(next, 'https://riverpen.invalid');
    if (
      target.origin === 'https://riverpen.invalid' &&
      !target.pathname.startsWith('/signin') &&
      !target.pathname.startsWith('/signup')
    ) {
      return next;
    }
  } catch {
    return '/dashboard';
  }

  return '/dashboard';
}

function getProviderStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined;
  }

  const response = (error as { response?: { status?: unknown } }).response;
  return typeof response?.status === 'number' ? response.status : undefined;
}

@Injectable()
export class GoogleOAuthService {
  private readonly callbackPath = '/api/auth/callback/google';

  constructor(private readonly config: ConfigService) {}

  createAuthorizationRequest(input: GoogleAuthStartInput): {
    authorizationUrl: string;
    stateCookie: string;
  } {
    if (input.flow === 'signup' && !input.acceptedTerms) {
      throw new ForbiddenException({
        code: 'TERMS_NOT_ACCEPTED',
        message: 'Accept the terms before creating an account.',
      });
    }

    const state = randomBytes(32).toString('base64url');
    const nonce = randomBytes(32).toString('base64url');
    const statePayload: GoogleStatePayload = {
      state,
      nonce,
      flow: input.flow,
      acceptedTerms: input.flow === 'signup' && input.acceptedTerms,
      nextPath: getSafeNextPath(input.next),
      expiresAt: Date.now() + GOOGLE_OAUTH_STATE_TTL_MS,
    };
    const stateCookie = this.signState(statePayload);
    const { client } = this.createClient();

    return {
      authorizationUrl: client.generateAuthUrl({
        access_type: 'online',
        prompt: 'select_account',
        response_type: 'code',
        scope: ['openid', 'email', 'profile'],
        state,
        nonce,
      }),
      stateCookie,
    };
  }

  async verifyAuthorization(
    code: string,
    state: string,
    stateCookie: string | undefined,
  ): Promise<GoogleIdentity> {
    const statePayload = this.verifyState(stateCookie);
    if (
      !statePayload ||
      statePayload.state !== state ||
      statePayload.expiresAt <= Date.now()
    ) {
      throw this.invalidAuthorization();
    }

    const { clientId, client } = this.createClient();
    const tokens = await client
      .getToken(code)
      .then(({ tokens: result }) => result)
      .catch((error: unknown) => {
        if (getProviderStatus(error) === 400 || getProviderStatus(error) === 401) {
          throw this.invalidAuthorization();
        }

        throw new ServiceUnavailableException(
          'Google sign-in is temporarily unavailable.',
        );
      });

    if (!tokens.id_token) {
      throw this.invalidAuthorization();
    }

    const payload = await client
      .verifyIdToken({
        idToken: tokens.id_token,
        audience: clientId,
      })
      .then((ticket) => ticket.getPayload())
      .catch((error: unknown) => {
        const status = getProviderStatus(error);
        if (status && status >= 500) {
          throw new ServiceUnavailableException(
            'Google sign-in is temporarily unavailable.',
          );
        }

        throw this.invalidAuthorization();
      });

    if (
      !payload ||
      payload.nonce !== statePayload.nonce ||
      payload.email_verified !== true ||
      typeof payload.email !== 'string' ||
      typeof payload.sub !== 'string'
    ) {
      throw this.invalidAuthorization();
    }

    const email = payload.email.trim().toLowerCase();
    if (!email || email.length > 320) {
      throw this.invalidAuthorization();
    }

    return {
      email,
      fullName:
        typeof payload.name === 'string' && payload.name.trim()
          ? payload.name.trim().slice(0, 120)
          : email.split('@')[0],
      flow: statePayload.flow,
      acceptedTerms: statePayload.acceptedTerms,
      nextPath: statePayload.nextPath,
    };
  }

  private createClient(): { clientId: string; client: OAuth2Client } {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    const clientSecret = this.config.get<string>('GOOGLE_CLIENT_SECRET');
    if (!clientId || !clientSecret) {
      throw new ServiceUnavailableException(
        'Google sign-in is not configured on the server.',
      );
    }

    const redirectUri = `${getFrontendOrigin(this.config)}${this.callbackPath}`;
    return {
      clientId,
      client: new OAuth2Client(clientId, clientSecret, redirectUri),
    };
  }

  private signState(payload: GoogleStatePayload): string {
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const secret = this.config.get<string>('GOOGLE_CLIENT_SECRET');
    if (!secret) {
      throw new ServiceUnavailableException(
        'Google sign-in is not configured on the server.',
      );
    }

    const signature = createHmac('sha256', secret)
      .update(encoded)
      .digest('base64url');
    return `${encoded}.${signature}`;
  }

  private verifyState(value: string | undefined): GoogleStatePayload | null {
    if (!value) {
      return null;
    }

    const separator = value.lastIndexOf('.');
    if (separator <= 0) {
      return null;
    }

    const encoded = value.slice(0, separator);
    const signature = value.slice(separator + 1);
    const secret = this.config.get<string>('GOOGLE_CLIENT_SECRET');
    if (!secret) {
      throw new ServiceUnavailableException(
        'Google sign-in is not configured on the server.',
      );
    }

    const expected = createHmac('sha256', secret).update(encoded).digest();
    let actual: Buffer;
    try {
      actual = Buffer.from(signature, 'base64url');
    } catch {
      return null;
    }

    if (
      actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)
    ) {
      return null;
    }

    try {
      const payload = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf8'),
      ) as Partial<GoogleStatePayload>;
      if (
        typeof payload.state !== 'string' ||
        typeof payload.nonce !== 'string' ||
        (payload.flow !== 'login' && payload.flow !== 'signup') ||
        typeof payload.acceptedTerms !== 'boolean' ||
        typeof payload.nextPath !== 'string' ||
        typeof payload.expiresAt !== 'number'
      ) {
        return null;
      }

      return payload as GoogleStatePayload;
    } catch {
      return null;
    }
  }

  private invalidAuthorization(): UnauthorizedException {
    return new UnauthorizedException({
      code: 'INVALID_GOOGLE_AUTHORIZATION',
      message: 'Google sign-in could not be verified. Please try again.',
    });
  }
}
