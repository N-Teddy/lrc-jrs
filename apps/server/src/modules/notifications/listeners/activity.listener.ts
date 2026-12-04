import { UserRole } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import type {
  ActivityCancelledEvent,
  ActivityCompletedEvent,
  ActivityCreatedEvent,
  ActivityDeletedEvent,
  ActivityReopenedEvent,
  ActivityUpdatedEvent,
  MonthlyDigestEvent,
  SystemAnnouncementEvent,
} from '../events/activity.events';
import { AppEvent } from '../events/app.events';
import { NotificationDispatchService } from '../notification-dispatch.service';
import { OnAppEvent } from '../on-app-event.decorator';

@Injectable()
export class ActivityNotificationListener {
  constructor(private readonly dispatch: NotificationDispatchService) {}

  @OnAppEvent(AppEvent.ACTIVITY_CREATED)
  async onActivityCreated(event: ActivityCreatedEvent): Promise<void> {
    const allTownIds = [event.hostTownId, ...event.includedTownIds];

    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: { townIds: allTownIds },
      level: 'INFO',
      action: 'ACTIVITY_CREATED',
      titleKey: 'notifications:activity.createdTitle',
      bodyKey: 'notifications:activity.createdBody',
      bodyParams: {
        title: event.activityTitle,
        date: event.scheduledDate,
        actor: event.actorName,
      },
      resource: {
        entityType: 'ACTIVITY',
        entityId: event.activityId,
        townId: event.hostTownId,
      },
    });
  }

  @OnAppEvent(AppEvent.ACTIVITY_UPDATED)
  async onActivityUpdated(event: ActivityUpdatedEvent): Promise<void> {
    // Rescheduled and location-changed are specific enough to get their own action codes
    const isRescheduled =
      event.changedFields.includes('date') ||
      event.changedFields.includes('scheduledDate');
    const isLocationChanged = event.changedFields.includes('location');

    let action:
      | 'ACTIVITY_UPDATED'
      | 'ACTIVITY_RESCHEDULED'
      | 'ACTIVITY_LOCATION_CHANGED' = 'ACTIVITY_UPDATED';
    let bodyKey = 'notifications:activity.updatedBody';

    if (isRescheduled) {
      action = 'ACTIVITY_RESCHEDULED';
      bodyKey = 'notifications:activity.rescheduledBody';
    } else if (isLocationChanged) {
      action = 'ACTIVITY_LOCATION_CHANGED';
      bodyKey = 'notifications:activity.locationChangedBody';
    }

    const bodyParams: Record<string, string | number> = {
      title: event.activityTitle,
      actor: event.actorName,
    };
    if (event.newDate) bodyParams['newDate'] = event.newDate;
    if (event.newLocation) bodyParams['newLocation'] = event.newLocation;

    const allTownIds = [event.hostTownId, ...event.includedTownIds];

    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: { townIds: allTownIds },
      level: 'INFO',
      action,
      titleKey: 'notifications:activity.updatedTitle',
      bodyKey,
      bodyParams,
      resource: {
        entityType: 'ACTIVITY',
        entityId: event.activityId,
        townId: event.hostTownId,
      },
    });
  }

  @OnAppEvent(AppEvent.ACTIVITY_CANCELLED)
  async onActivityCancelled(event: ActivityCancelledEvent): Promise<void> {
    const allTownIds = [event.hostTownId, ...event.includedTownIds];

    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: { townIds: allTownIds },
      level: 'WARNING',
      action: 'ACTIVITY_CANCELLED',
      titleKey: 'notifications:activity.cancelledTitle',
      bodyKey: 'notifications:activity.cancelledBody',
      bodyParams: { title: event.activityTitle, actor: event.actorName },
      resource: {
        entityType: 'ACTIVITY',
        entityId: event.activityId,
        townId: event.hostTownId,
      },
    });
  }

  @OnAppEvent(AppEvent.ACTIVITY_REOPENED)
  async onActivityReopened(event: ActivityReopenedEvent): Promise<void> {
    const allTownIds = [event.hostTownId, ...event.includedTownIds];

    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: { townIds: allTownIds },
      level: 'INFO',
      action: 'ACTIVITY_REOPENED',
      titleKey: 'notifications:activity.reopenedTitle',
      bodyKey: 'notifications:activity.reopenedBody',
      bodyParams: { title: event.activityTitle, actor: event.actorName },
      resource: {
        entityType: 'ACTIVITY',
        entityId: event.activityId,
        townId: event.hostTownId,
      },
    });
  }

  @OnAppEvent(AppEvent.ACTIVITY_COMPLETED)
  async onActivityCompleted(event: ActivityCompletedEvent): Promise<void> {
    const allTownIds = [event.hostTownId, ...event.includedTownIds];

    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: { townIds: allTownIds },
      level: 'SUCCESS',
      action: 'ACTIVITY_COMPLETED',
      titleKey: 'notifications:activity.completedTitle',
      bodyKey: 'notifications:activity.completedBody',
      bodyParams: { title: event.activityTitle, actor: event.actorName },
      resource: {
        entityType: 'ACTIVITY',
        entityId: event.activityId,
        townId: event.hostTownId,
      },
    });
  }

  @OnAppEvent(AppEvent.ACTIVITY_DELETED)
  async onActivityDeleted(event: ActivityDeletedEvent): Promise<void> {
    const allTownIds = [event.hostTownId, ...event.includedTownIds];

    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: { townIds: allTownIds, roles: [UserRole.AP, UserRole.PC] },
      level: 'WARNING',
      action: 'ACTIVITY_DELETED',
      titleKey: 'notifications:activity.deletedTitle',
      bodyKey: 'notifications:activity.deletedBody',
      bodyParams: { title: event.activityTitle, actor: event.actorName },
      resource: {
        entityType: 'ACTIVITY',
        entityId: event.activityId,
        townId: event.hostTownId,
      },
    });
  }

  @OnAppEvent(AppEvent.SYSTEM_ANNOUNCEMENT)
  async onSystemAnnouncement(event: SystemAnnouncementEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      target: {
        global: true,
        ...(event.targetRoles ? { roles: event.targetRoles as never } : {}),
      },
      level: 'INFO',
      action: 'SYSTEM_ANNOUNCEMENT',
      titleKey: event.titleKey,
      bodyKey: event.bodyKey,
      bodyParams: event.bodyParams,
      resource: { entityType: 'SYSTEM' },
    });
  }

  @OnAppEvent(AppEvent.REMINDER_MONTHLY_DIGEST)
  async onMonthlyDigest(event: MonthlyDigestEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app'],
      recipientIds: [event.pcId],
      level: 'INFO',
      action: 'MONTHLY_ACTIVITIES_DIGEST',
      titleKey: 'notifications:reminder.monthlyDigestTitle',
      bodyKey: 'notifications:reminder.monthlyDigestBody',
      bodyParams: {
        month: event.month,
        year: event.year,
        total: event.activitiesCount,
        completed: event.completedCount,
        pending: event.pendingCount,
      },
      resource: { entityType: 'ACTIVITY', townId: event.townId },
    });
  }
}
