import { UserRole } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import type {
  ActivityCreatedEvent,
  ActivityEvent,
  ActivityUpdatedEvent,
} from '../events/activity.events';
import { AppEvent } from '../events/app.events';
import {
  type AppNotice,
  NotificationDispatchService,
} from '../notification-dispatch.service';
import { OnAppEvent } from '../on-app-event.decorator';
import { aboutActivity } from './about-activity.util';

@Injectable()
export class ActivityNotificationListener {
  constructor(private readonly dispatch: NotificationDispatchService) {}

  /** Tells the host, venue and included towns about an activity. */
  private tellTowns(
    event: ActivityEvent,
    notice: AppNotice,
    roles?: UserRole[],
  ): Promise<void> {
    return this.dispatch.toGroup(
      { townIds: event.townIds, roles },
      { ...aboutActivity('ACTIVITY', event), ...notice },
      event.actorId,
    );
  }

  @OnAppEvent(AppEvent.ACTIVITY_CREATED)
  onCreated(event: ActivityCreatedEvent): Promise<void> {
    return this.tellTowns(event, {
      level: 'INFO',
      action: 'ACTIVITY_CREATED',
      text: 'activity.created',
      bodyParams: {
        title: event.activityTitle,
        date: event.scheduledDate,
        actor: event.actorName,
      },
    });
  }

  @OnAppEvent(AppEvent.ACTIVITY_UPDATED)
  async onUpdated(event: ActivityUpdatedEvent): Promise<void> {
    // A new date or place gets its own message
    const { action, bodyText } = event.changedFields.includes('date')
      ? ({
          action: 'ACTIVITY_RESCHEDULED',
          bodyText: 'activity.rescheduledBody',
        } as const)
      : event.changedFields.includes('location')
        ? ({
            action: 'ACTIVITY_LOCATION_CHANGED',
            bodyText: 'activity.locationChangedBody',
          } as const)
        : ({ action: 'ACTIVITY_UPDATED', bodyText: undefined } as const);

    await this.tellTowns(event, {
      level: 'INFO',
      action,
      text: 'activity.updated',
      bodyText,
      bodyParams: {
        title: event.activityTitle,
        actor: event.actorName,
        ...(event.newDate ? { newDate: event.newDate } : {}),
        ...(event.newLocation ? { newLocation: event.newLocation } : {}),
      },
    });
    await this.tellRemovedTowns(event);
  }

  /** The coordinators of a town taken out of the activity hear about it. */
  private tellRemovedTowns(event: ActivityUpdatedEvent): Promise<void> {
    if (!event.removedTownIds?.length) return Promise.resolve();
    return this.dispatch.toGroup(
      { townIds: event.removedTownIds, roles: [UserRole.PC] },
      {
        ...aboutActivity('ACTIVITY', event),
        level: 'WARNING',
        action: 'ACTIVITY_UPDATED',
        text: 'activity.townRemoved',
      },
      event.actorId,
    );
  }

  @OnAppEvent(AppEvent.ACTIVITY_CANCELLED)
  onCancelled(event: ActivityEvent): Promise<void> {
    return this.tellTowns(event, {
      level: 'WARNING',
      action: 'ACTIVITY_CANCELLED',
      text: 'activity.cancelled',
    });
  }

  @OnAppEvent(AppEvent.ACTIVITY_REOPENED)
  onReopened(event: ActivityEvent): Promise<void> {
    return this.tellTowns(event, {
      level: 'INFO',
      action: 'ACTIVITY_REOPENED',
      text: 'activity.reopened',
    });
  }

  @OnAppEvent(AppEvent.ACTIVITY_COMPLETED)
  onCompleted(event: ActivityEvent): Promise<void> {
    return this.tellTowns(event, {
      level: 'SUCCESS',
      action: 'ACTIVITY_COMPLETED',
      text: 'activity.completed',
    });
  }

  @OnAppEvent(AppEvent.ACTIVITY_DELETED)
  onDeleted(event: ActivityEvent): Promise<void> {
    return this.tellTowns(
      event,
      {
        level: 'WARNING',
        action: 'ACTIVITY_DELETED',
        text: 'activity.deleted',
      },
      [UserRole.AP, UserRole.PC],
    );
  }
}
