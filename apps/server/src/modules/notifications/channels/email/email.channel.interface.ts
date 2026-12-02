import type { INotificationChannel } from '../channel.interface';

export interface IEmailChannel extends INotificationChannel {
  readonly type: 'email';
  sendPasswordResetOtp(
    to: string,
    data: { fullName: string; code: string; expiresInMinutes: number },
  ): Promise<boolean>;
  sendTemporaryPassword(
    to: string,
    data: { fullName: string; tempPassword: string; expiresInHours: number },
    locale?: 'fr' | 'en',
  ): Promise<boolean>;
}

export const EMAIL_CHANNEL = Symbol('EMAIL_CHANNEL');
