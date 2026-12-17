import type { Locale, MessageTemplate } from '../message-template.interface';

/** Fills `templates/emails/layout.hbs`, which every email shares. */
export interface EmailText {
  subject: string;
  heading: string;
  /** Follows "Hello <name>,". */
  message: string;
  /** The code or password the email delivers, with the button to use it. */
  secret?: {
    value: string;
    isCode: boolean;
    expiry: string;
    button: string;
    note: string;
  };
}

export const EMAIL_GREETING: Record<Locale, string> = {
  fr: 'Bonjour',
  en: 'Hello',
};

const SIGN_IN_BUTTON: Record<Locale, string> = {
  fr: 'Se connecter à la plateforme',
  en: 'Sign in to platform',
};

/** Fills `templates/emails/open-app.hbs`, the page behind an email's button. */
export const OPEN_APP_TEXT: Record<
  Locale,
  { heading: string; message: string; button: string }
> = {
  fr: {
    heading: 'Ouverture de LRC JRS',
    message:
      "Si rien ne se passe, cliquez sur le bouton. L'application LRC JRS doit être installée sur cet appareil.",
    button: "Ouvrir l'application",
  },
  en: {
    heading: 'Opening LRC JRS',
    message:
      'If nothing happens, click the button. The LRC JRS app must be installed on this device.',
    button: 'Open the app',
  },
};

export function emailText(
  template: MessageTemplate,
  locale: Locale,
): EmailText {
  const french = locale === 'fr';
  const button = SIGN_IN_BUTTON[locale];

  switch (template.type) {
    case 'password-reset': {
      const { code: value, expiresInMinutes } = template.data;
      return french
        ? {
            subject: 'Réinitialisation de votre mot de passe - LRC JRS',
            heading: 'Réinitialisation de mot de passe',
            message:
              'entrez ce code de vérification pour définir un nouveau mot de passe :',
            secret: {
              value,
              isCode: true,
              expiry: `Expire dans ${expiresInMinutes} minutes`,
              button,
              note: "Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet email en toute sécurité.",
            },
          }
        : {
            subject: 'Reset your password - LRC JRS',
            heading: 'Password reset',
            message: 'enter this verification code to choose a new password:',
            secret: {
              value,
              isCode: true,
              expiry: `Expires in ${expiresInMinutes} minutes`,
              button,
              note: 'If you did not ask for this, you can safely ignore this email.',
            },
          };
    }
    case 'temporary-password': {
      const { tempPassword: value, expiresInHours } = template.data;
      return french
        ? {
            subject: 'Bienvenue sur LRC JRS - Vos accès temporaires',
            heading: 'Vos accès à la plateforme',
            message:
              'votre compte a été activé. Voici votre mot de passe temporaire pour votre première connexion :',
            secret: {
              value,
              isCode: false,
              expiry: `Expire dans ${expiresInHours} heures`,
              button,
              note: 'Il vous sera demandé de définir votre mot de passe personnel dès votre connexion.',
            },
          }
        : {
            subject: 'Welcome to LRC JRS - Your temporary access credentials',
            heading: 'Your platform credentials',
            message:
              'your platform account has been activated. Here is your temporary password for your initial sign-in:',
            secret: {
              value,
              isCode: false,
              expiry: `Expires in ${expiresInHours} hours`,
              button,
              note: 'You will be prompted to choose your permanent personal password immediately upon signing in.',
            },
          };
    }
    case 'access-revoked':
      return french
        ? {
            subject: 'Votre accès à LRC JRS a été désactivé',
            heading: 'Votre accès a été désactivé',
            message:
              'votre accès à la plateforme LRC JRS a été désactivé. Pour toute question, veuillez contacter le responsable de votre ville.',
          }
        : {
            subject: 'Your LRC JRS access has been turned off',
            heading: 'Your access has been turned off',
            message:
              'your access to the LRC JRS platform has been turned off. If you have any questions, please contact your town coordinator.',
          };
    case 'contact-changed': {
      const { actor } = template.data;
      return french
        ? {
            subject: 'Vos coordonnées LRC JRS ont été modifiées',
            heading: 'Vos coordonnées ont été modifiées',
            message: `${actor} a modifié le numéro de téléphone ou l'adresse e-mail de votre compte LRC JRS. Si vous n'étiez pas au courant, contactez immédiatement un administrateur.`,
          }
        : {
            subject: 'Your LRC JRS contact details were changed',
            heading: 'Your contact details were changed',
            message: `${actor} changed the phone number or email address of your LRC JRS account. If you did not expect this, contact an administrator right away.`,
          };
    }
  }
}
