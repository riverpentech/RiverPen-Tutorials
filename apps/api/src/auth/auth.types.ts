export type AuthRole = 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: AuthRole;
  emailVerified: boolean;
}

export interface AccessTokenPayload {
  sub: string;
  sid: string;
  role: AuthRole;
  tokenType: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  tokenType: 'refresh';
}

export interface AuthSession {
  user: AuthenticatedUser;
  accessToken: string;
  refreshToken: string;
}
