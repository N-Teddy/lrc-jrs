import { Injectable } from '@nestjs/common';
import type {
  ActivityEvent,
  AttendanceRecordedEvent,
} from '../events/activity.events';
import { AppEvent } from '../events/app.events';
import { NotificationDispatchService } from '../notification-dispatch.service';
import { OnAppEvent } from '../on-app-event.decorator';
import { aboutActivity } from './about-activity.util';

@Injectable()
export class AttendanceNotificationListener {
  constructor(private readonly dispatch: NotificationDispatchService) {}

  @OnAppEvent(AppEvent.ATTENDANCE_RECORDED)
  onRecorded(event: AttendanceRecordedEvent): Promise<void> {
    return this.dispatch.toLeaders(event, {
      ...aboutActivity('ATTENDANCE', event),
      level: 'SUCCESS',
      action: 'ATTENDANCE_RECORDED',
      text: 'attendance.recorded',
      bodyParams: {
        title: event.activityTitle,
        count: event.attendeeCount,
        actor: event.actorName,
      },
    });
  }

  @OnAppEvent(AppEvent.ATTENDANCE_LOCKED)
  onLocked(event: ActivityEvent): Promise<void> {
    return this.dispatch.toLeaders(event, {
      ...aboutActivity('ATTENDANCE', event),
      level: 'INFO',
      action: 'ATTENDANCE_LOCKED',
      text: 'attendance.locked',
      push: false,
    });
  }

  @OnAppEvent(AppEvent.ATTENDANCE_UNLOCKED)
  onUnlocked(event: ActivityEvent): Promise<void> {
    return this.dispatch.toLeaders(event, {
      ...aboutActivity('ATTENDANCE', event),
      level: 'INFO',
      action: 'ATTENDANCE_UNLOCKED',
      text: 'attendance.unlocked',
      push: false,
    });
  }
}
