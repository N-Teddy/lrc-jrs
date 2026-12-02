import type { INotificationChannel } from '../channel.interface';

export interface IWhatsAppChannel extends INotificationChannel {
  readonly type: 'whatsapp';
  sendText(to: string, text: string): Promise<boolean>;
  checkContact(phoneNumber: string): Promise<boolean>;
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

export const WHATSAPP_CHANNEL = Symbol('WHATSAPP_CHANNEL');
