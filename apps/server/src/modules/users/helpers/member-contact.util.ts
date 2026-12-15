import type { UserDocument } from '../../../database/schemas';

/** Where a message can reach someone who can no longer open the app. */
export function contactOf(
  user: Pick<UserDocument, 'phoneNumber' | 'email' | 'preferredLanguage'>,
): { phoneNumber?: string; email?: string; locale: 'fr' | 'en' } {
  return {
    phoneNumber: user.phoneNumber,
    email: user.email,
    locale: user.preferredLanguage ?? 'fr',
  };
}
