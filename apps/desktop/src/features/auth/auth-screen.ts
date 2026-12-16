import type { IAuthUser } from '@jrs/shared';

export type AuthChannel = 'auto' | 'whatsapp' | 'email';

export interface SetupSession {
  setupToken: string;
  user: IAuthUser;
}

/** The screen a signed-out person is on, with what that screen needs. */
export type AuthScreen =
  | { name: 'login'; identifier?: string }
  | ({ name: 'setup' } & SetupSession)
  | { name: 'forgot-password'; identifier: string }
  | {
      name: 'verify-otp';
      identifier: string;
      channel: AuthChannel;
      /** Filled in when the person opens the link from the email. */
      code?: string;
    }
  | { name: 'reset-password'; identifier: string; resetToken: string };
