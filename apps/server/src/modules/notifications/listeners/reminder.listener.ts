import { Injectable } from '@nestjs/common';
import { TemplateLoaderUtil } from '../../../core/utils/template-loader.util';
import type {
  ActivityReminderEvent,
  ReminderWhatsAppRequestedEvent,
  ReportUploadWarningEvent,
} from '../events/activity.events';
import { AppEvent } from '../events/app.events';
import { NotificationDispatchService } from '../notification-dispatch.service';
import { OnAppEvent } from '../on-app-event.decorator';

@Injectable()
export class ReminderNotificationListener {
  constructor(private readonly dispatch: NotificationDispatchService) {}

  @OnAppEvent(AppEvent.REMINDER_WHATSAPP_REQUESTED)
  async onWhatsAppRequested(
    event: ReminderWhatsAppRequestedEvent,
  ): Promise<void> {
    await this.dispatch.send({
      channels: ['whatsapp'],
      directRecipients: [
        {
          phone: event.phoneNumber,
          locale: event.locale,
        },
      ],
      level: 'INFO',
      action: 'SYSTEM_ANNOUNCEMENT',
      titleKey: 'notifications:reminder.whatsappTitle',
      bodyKey: 'notifications:reminder.whatsappBody',
      renderedBody: TemplateLoaderUtil.render(
        event.templatePath,
        event.templateData,
      ),
    });
  }

  @OnAppEvent(AppEvent.REMINDER_ACTIVITY_2_WEEKS)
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

  @OnAppEvent(AppEvent.REMINDER_ACTIVITY_1_WEEK)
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

  @OnAppEvent(AppEvent.REMINDER_REPORT_MISSING)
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
