import type { NotificationResource } from '@jrs/shared';
import type { ActivityEvent } from '../events/activity.events';
import type { AppNotice } from '../notification-dispatch.service';

/** The values and the link most activity notices share. */
export function aboutActivity(
  entityType: NotificationResource['entityType'],
  event: ActivityEvent,
): Pick<AppNotice, 'bodyParams' | 'resource'> {
  return {
    bodyParams: { title: event.activityTitle, actor: event.actorName },
    resource: {
      entityType,
      entityId: event.activityId,
      townId: event.hostTownId,
    },
  };
}
