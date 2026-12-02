import { UserRole } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { AppEvent } from '../events/app.events';
import type {
  AttendanceLockedEvent,
  AttendanceRecordedEvent,
  AttendanceUnlockedEvent,
} from '../events/attendance.events';
import { NotificationDispatchService } from '../notification-dispatch.service';

@Injectable()
export class AttendanceNotificationListener {
  constructor(private readonly dispatch: NotificationDispatchService) {}

  @OnEvent(AppEvent.ATTENDANCE_RECORDED)
  async onAttendanceRecorded(event: AttendanceRecordedEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: { townId: event.townId, roles: [UserRole.AP, UserRole.PC] },
      level: 'SUCCESS',
      action: 'ATTENDANCE_RECORDED',
      titleKey: 'notifications:attendance.recordedTitle',
      bodyKey: 'notifications:attendance.recordedBody',
      bodyParams: {
        title: event.activityTitle,
        count: event.attendeeCount,
        actor: event.actorName,
      },
      resource: {
        entityType: 'ATTENDANCE',
        entityId: event.activityId,
        townId: event.townId,
      },
    });
  }

  @OnEvent(AppEvent.ATTENDANCE_LOCKED)
  async onAttendanceLocked(event: AttendanceLockedEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app'],
      actorId: event.actorId,
      target: { townId: event.townId, roles: [UserRole.AP, UserRole.PC] },
      level: 'INFO',
      action: 'ATTENDANCE_LOCKED',
      titleKey: 'notifications:attendance.lockedTitle',
      bodyKey: 'notifications:attendance.lockedBody',
      bodyParams: { title: event.activityTitle, actor: event.actorName },
      resource: {
        entityType: 'ATTENDANCE',
        entityId: event.activityId,
        townId: event.townId,
      },
    });
  }

  @OnEvent(AppEvent.ATTENDANCE_UNLOCKED)
  async onAttendanceUnlocked(event: AttendanceUnlockedEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app'],
      actorId: event.actorId,
      target: { townId: event.townId, roles: [UserRole.AP, UserRole.PC] },
      level: 'INFO',
      action: 'ATTENDANCE_UNLOCKED',
      titleKey: 'notifications:attendance.unlockedTitle',
      bodyKey: 'notifications:attendance.unlockedBody',
      bodyParams: { title: event.activityTitle, actor: event.actorName },
      resource: {
        entityType: 'ATTENDANCE',
        entityId: event.activityId,
        townId: event.townId,
      },
    });
  }
}
