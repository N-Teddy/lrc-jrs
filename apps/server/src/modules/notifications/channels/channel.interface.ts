import type {
  NotificationAction,
  NotificationLevel,
  NotificationResource,
} from '@jrs/shared';

export type ChannelType = 'in-app' | 'push' | 'whatsapp' | 'email';

export type DeliveryTemplate =
  | {
      type: 'password-reset-otp';
      data: { fullName: string; code: string; expiresInMinutes: number };
    }
  | {
      type: 'temporary-password';
      data: { fullName: string; tempPassword: string; expiresInHours: number };
    }
  | {
      type: 'access-revoked';
      data: { fullName: string };
    };

/**
 * Everything a channel needs to deliver one notification to one recipient.
 * Each channel picks the fields relevant to its delivery mechanism and ignores the rest.
 */
export interface ChannelPayload {
  recipientId?: string;
  recipientPhone?: string;
  recipientEmail?: string;
  recipientPushTokens?: string[];
  recipientLocale?: 'fr' | 'en';
  titleKey: string;
  titleParams?: Record<string, string | number>;
  bodyKey: string;
  bodyParams?: Record<string, string | number>;
  /**
   * Pre-rendered human-readable text for channels that cannot do i18n client-side
   * (WhatsApp, Email). The listener that uses those channels must supply this.
   */
  renderedBody?: string;
  deliveryTemplate?: DeliveryTemplate;
  level: NotificationLevel;
  action: NotificationAction;
  resource?: NotificationResource;
}

export interface INotificationChannel {
  readonly type: ChannelType;
  /**
   * Deliver a notification payload to a single recipient.
   * Channels handle their own errors internally and return false only on hard failure.
   */
  deliver(payload: ChannelPayload): Promise<boolean>;
}
