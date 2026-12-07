import type { INotification, NotificationResource } from '@jrs/shared';

interface NotificationDocLike {
  _id: { toString(): string };
  recipientId: string;
  townId?: string;
  level: unknown;
  action?: unknown;
  titleKey: string;
  titleParams?: unknown;
  bodyKey: string;
  bodyParams?: unknown;
  resource?: unknown;
  read?: boolean;
  readAt?: Date | string;
  createdAt?: Date | string;
}

export function mapNotificationDoc(doc: NotificationDocLike): INotification {
  return {
    _id: doc._id.toString(),
    recipientId: doc.recipientId,
    townId: doc.townId,
    level: doc.level as INotification['level'],
    action: doc.action as INotification['action'],
    titleKey: doc.titleKey,
    titleParams: doc.titleParams as Record<string, string | number> | undefined,
    bodyKey: doc.bodyKey,
    bodyParams: doc.bodyParams as Record<string, string | number> | undefined,
    resource: doc.resource as unknown as NotificationResource | undefined,
    read: doc.read ?? false,
    readAt: doc.readAt ? new Date(doc.readAt).toISOString() : undefined,
    createdAt: doc.createdAt
      ? new Date(doc.createdAt).toISOString()
      : new Date().toISOString(),
  };
}
