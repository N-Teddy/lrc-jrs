import type { UserRole } from '@jrs/shared';
import type { Types } from 'mongoose';

export type JwtPurpose = 'access' | 'setup';

export enum TokenType {
  ACCESS = 'access',
  SETUP = 'setup',
  REFRESH = 'refresh',
}

export enum SecretType {
  PASSWORD = 'password',
  OTP = 'otp',
}

export interface JwtPayload {
  sub: string;
  purpose: JwtPurpose;
  role?: UserRole;
  homeTownId?: string;
  iat?: number;
  exp?: number;
}

export interface AccessTokenSubject {
  id: string;
  role: UserRole;
  homeTownId: string;
}

export interface SetupTokenSubject {
  userId: string;
}

export interface RefreshTokenSubject {
  userId: string | Types.ObjectId;
}

export interface AuthSessionTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}
