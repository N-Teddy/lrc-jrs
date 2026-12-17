export type Locale = 'fr' | 'en';

/** A message sent outside the app, to a phone number or an email address. */
export type MessageTemplate =
  | {
      type: 'password-reset';
      data: { fullName: string; code: string; expiresInMinutes: number };
    }
  | {
      type: 'temporary-password';
      data: { fullName: string; tempPassword: string; expiresInHours: number };
    }
  | { type: 'access-revoked'; data: { fullName: string } }
  | { type: 'contact-changed'; data: { fullName: string; actor: string } };

export interface MessageContact {
  phoneNumber?: string;
  email?: string;
  locale?: Locale;
}
