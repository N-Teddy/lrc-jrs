import type { UserRole } from '@jrs/shared';

export type JwtPurpose = 'access' | 'setup';

export { SecretType } from '../enums';

export interface JwtPayload {
  sub: string;
  purpose: JwtPurpose;
  role?: UserRole;
  homeTownId?: string;
  /** The sign-in this access token belongs to (see RefreshToken.sessionId). */
  sid?: string;
  iat?: number;
  exp?: number;
}

export interface AuthSessionTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}
