import { UserRole } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { AppEvent } from '../events/app.events';
import type {
  DriveFileDeletedEvent,
  DriveFileUploadedEvent,
  ReportDeletedEvent,
  ReportUploadedEvent,
} from '../events/report.events';
import { NotificationDispatchService } from '../notification-dispatch.service';
import { OnAppEvent } from '../on-app-event.decorator';

@Injectable()
export class ReportNotificationListener {
  constructor(private readonly dispatch: NotificationDispatchService) {}

  @OnAppEvent(AppEvent.REPORT_UPLOADED)
  async onReportUploaded(event: ReportUploadedEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app', 'push'],
      actorId: event.actorId,
      target: { townIds: event.townIds, roles: [UserRole.AP, UserRole.PC] },
      level: 'SUCCESS',
      action: 'REPORT_UPLOADED',
      titleKey: 'notifications:report.uploadedTitle',
      bodyKey: 'notifications:report.uploadedBody',
      bodyParams: { title: event.activityTitle, actor: event.actorName },
      resource: {
        entityType: 'REPORT',
        entityId: event.activityId,
        townId: event.hostTownId,
      },
    });
  }

  @OnAppEvent(AppEvent.REPORT_DELETED)
  async onReportDeleted(event: ReportDeletedEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app'],
      actorId: event.actorId,
      target: { townIds: event.townIds, roles: [UserRole.AP, UserRole.PC] },
      level: 'WARNING',
      action: 'REPORT_DELETED',
      titleKey: 'notifications:report.deletedTitle',
      bodyKey: 'notifications:report.deletedBody',
      bodyParams: { title: event.activityTitle, actor: event.actorName },
      resource: {
        entityType: 'REPORT',
        entityId: event.activityId,
        townId: event.hostTownId,
      },
    });
  }

  @OnAppEvent(AppEvent.DRIVE_FILE_UPLOADED)
  async onDriveFileUploaded(event: DriveFileUploadedEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app'],
      actorId: event.actorId,
      target: { townIds: event.townIds, roles: [UserRole.AP, UserRole.PC] },
      level: 'INFO',
      action: 'DRIVE_FILE_UPLOADED',
      titleKey: 'notifications:drive.fileUploadedTitle',
      bodyKey: 'notifications:drive.fileUploadedBody',
      bodyParams: {
        title: event.activityTitle,
        fileName: event.fileName,
        actor: event.actorName,
      },
      resource: {
        entityType: 'DRIVE_FILE',
        entityId: event.activityId,
        townId: event.hostTownId,
      },
    });
  }

  @OnAppEvent(AppEvent.DRIVE_FILE_DELETED)
  async onDriveFileDeleted(event: DriveFileDeletedEvent): Promise<void> {
    await this.dispatch.send({
      channels: ['in-app'],
      actorId: event.actorId,
      target: { townIds: event.townIds, roles: [UserRole.AP, UserRole.PC] },
      level: 'WARNING',
      action: 'DRIVE_FILE_DELETED',
      titleKey: 'notifications:drive.fileDeletedTitle',
      bodyKey: 'notifications:drive.fileDeletedBody',
      bodyParams: {
        title: event.activityTitle,
        fileName: event.fileName,
        actor: event.actorName,
      },
      resource: {
        entityType: 'DRIVE_FILE',
        entityId: event.activityId,
        townId: event.hostTownId,
      },
    });
  }
}
