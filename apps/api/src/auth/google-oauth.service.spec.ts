import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { jest } from '@jest/globals';

import { GoogleOAuthService } from './google-oauth.service.js';

describe('GoogleOAuthService', () => {
  let module: TestingModule;
  let service: GoogleOAuthService;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      providers: [
        GoogleOAuthService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((name: string) => {
              const values: Record<string, string> = {
                GOOGLE_CLIENT_ID: 'google-client-id',
                GOOGLE_CLIENT_SECRET: 'google-client-secret',
                FRONTEND_URL: 'http://localhost:3000',
              };
              return values[name];
            }),
          },
        },
      ],
    }).compile();
    service = module.get(GoogleOAuthService);
  });

  afterEach(async () => {
    await module.close();
  });

  it('creates a nonce-bound authorization request with the frontend callback', () => {
    const request = service.createAuthorizationRequest({
      flow: 'login',
      acceptedTerms: false,
    });
    const authorizationUrl = new URL(request.authorizationUrl);

    expect(authorizationUrl.origin).toBe('https://accounts.google.com');
    expect(authorizationUrl.searchParams.get('client_id')).toBe(
      'google-client-id',
    );
    expect(authorizationUrl.searchParams.get('redirect_uri')).toBe(
      'http://localhost:3000/api/auth/callback/google',
    );
    expect(authorizationUrl.searchParams.get('response_type')).toBe('code');
    expect(authorizationUrl.searchParams.get('nonce')).toBeTruthy();
    expect(request.stateCookie.split('.')).toHaveLength(2);
  });

  it('rejects signup authorization unless terms were accepted', () => {
    expect(() =>
      service.createAuthorizationRequest({
        flow: 'signup',
        acceptedTerms: false,
      }),
    ).toThrow(ForbiddenException);
  });

  it('rejects a callback whose state does not match the signed state cookie', async () => {
    const request = service.createAuthorizationRequest({
      flow: 'login',
      acceptedTerms: false,
    });
    const state = new URL(request.authorizationUrl).searchParams.get('state');

    await expect(
      service.verifyAuthorization(
        'authorization-code',
        `${state}-modified`,
        request.stateCookie,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
