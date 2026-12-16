import { Injectable } from '@nestjs/common';
import type { ActivityEvent } from '../events/activity.events';
import { AppEvent } from '../events/app.events';
import { NotificationDispatchService } from '../notification-dispatch.service';
import { OnAppEvent } from '../on-app-event.decorator';
import { aboutActivity } from './about-activity.util';

@Injectable()
export class ReportNotificationListener {
  constructor(private readonly dispatch: NotificationDispatchService) {}

  @OnAppEvent(AppEvent.REPORT_UPLOADED)
  onUploaded(event: ActivityEvent): Promise<void> {
    return this.dispatch.toLeaders(event, {
      ...aboutActivity('REPORT', event),
      level: 'SUCCESS',
      action: 'REPORT_UPLOADED',
      text: 'report.uploaded',
    });
  }

  @OnAppEvent(AppEvent.REPORT_DELETED)
  onDeleted(event: ActivityEvent): Promise<void> {
    return this.dispatch.toLeaders(event, {
      ...aboutActivity('REPORT', event),
      level: 'WARNING',
      action: 'REPORT_DELETED',
      text: 'report.deleted',
      push: false,
    });
  }
}
