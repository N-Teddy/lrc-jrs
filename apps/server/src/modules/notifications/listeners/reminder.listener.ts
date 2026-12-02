import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type {
  ActivityReminderEvent,
  ReportUploadWarningEvent,
} from '../events/activity.events';
import { AppEvent } from '../events/app.events';
import { NotificationDispatchService } from '../notification-dispatch.service';

@Injectable()
export class ReminderNotificationListener {
  constructor(private readonly dispatch: NotificationDispatchService) {}

  @OnEvent(AppEvent.REMINDER_ACTIVITY_2_WEEKS)
  async onActivityReminder2Weeks(event: ActivityReminderEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      recipientIds: [event.hostPcId],
      level: 'INFO',
      action: 'ACTIVITY_REMINDER_2_WEEKS',
      titleKey: 'notifications:reminder.activity2WeeksTitle',
      bodyKey: 'notifications:reminder.activity2WeeksBody',
      bodyParams: {
        title: event.activityTitle,
        date: event.scheduledDate,
        days: event.daysUntil,
      },
      resource: {
        entityType: 'ACTIVITY',
        entityId: event.activityId,
        townId: event.hostTownId,
      },
    });
  }

  @OnEvent(AppEvent.REMINDER_ACTIVITY_1_WEEK)
  async onActivityReminder1Week(event: ActivityReminderEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      recipientIds: [event.hostPcId],
      level: 'WARNING',
      action: 'ACTIVITY_REMINDER_1_WEEK',
      titleKey: 'notifications:reminder.activity1WeekTitle',
      bodyKey: 'notifications:reminder.activity1WeekBody',
      bodyParams: {
        title: event.activityTitle,
        date: event.scheduledDate,
        days: event.daysUntil,
      },
      resource: {
        entityType: 'ACTIVITY',
        entityId: event.activityId,
        townId: event.hostTownId,
      },
    });
  }

  @OnEvent(AppEvent.REMINDER_REPORT_MISSING)
  async onReportMissing(event: ReportUploadWarningEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      recipientIds: [event.pcId],
      level: 'WARNING',
      action: 'REPORT_UPLOAD_WARNING',
      titleKey: 'notifications:reminder.reportWarningTitle',
      bodyKey: 'notifications:reminder.reportWarningBody',
      bodyParams: { title: event.activityTitle },
      resource: {
        entityType: 'REPORT',
        entityId: event.activityId,
        townId: event.townId,
        subTab: 'report',
      },
    });
  }
}
