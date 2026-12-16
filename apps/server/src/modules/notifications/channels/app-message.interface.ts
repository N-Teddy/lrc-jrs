import type {
  NotificationAction,
  NotificationLevel,
  NotificationResource,
} from '@jrs/shared';

type TextParams = Record<string, string | number>;

/** A notification inside the app. Its texts are translation keys. */
export interface AppMessage {
  level: NotificationLevel;
  action: NotificationAction;
  titleKey: string;
  titleParams?: TextParams;
  bodyKey: string;
  bodyParams?: TextParams;
  resource?: NotificationResource;
}
