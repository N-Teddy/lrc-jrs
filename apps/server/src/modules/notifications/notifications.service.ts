import {
  ErrorCode,
  type INotification,
  NOTIFICATION_CATEGORIES,
  type NotificationQueryDto,
  type OperationResult,
  operationResult,
  PaginationUtil,
  type SessionEndReason,
  SuccessCode,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, type QueryFilter, Types } from 'mongoose';
import {
  BadRequestAppException,
  NotFoundAppException,
} from '../../core/exceptions/app.exception';
import {
  Notification,
  type NotificationDocument,
} from '../../database/schemas/notification.schema';
import { InAppGateway } from './channels/in-app/in-app.gateway';
import { mapNotificationDoc } from './notification.mapper';
import { notificationSearchFilter } from './notification-search.util';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<NotificationDocument>,
    private readonly notificationsGateway: InAppGateway,
  ) {}

  /**
   * Get paginated notifications for current user
   */
  async getUserNotifications(
    userId: string,
    queryDto: NotificationQueryDto,
  ): Promise<{
    data: INotification[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const { page, limit, skip } = PaginationUtil.normalize(queryDto);

    const filter: QueryFilter<NotificationDocument> = { recipientId: userId };
    if (queryDto.unreadOnly) {
      filter.read = false;
    }
    if (queryDto.category) {
      filter['resource.entityType'] = {
        $in: [...NOTIFICATION_CATEGORIES[queryDto.category]],
      };
    }
    if (queryDto.townId) {
      filter.$or = [
        { townId: queryDto.townId },
        { 'resource.townId': queryDto.townId },
      ];
    }
    const search = notificationSearchFilter(queryDto.q);
    if (search) Object.assign(filter, search);

    const [docs, total] = await Promise.all([
      this.notificationModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.notificationModel.countDocuments(filter).exec(),
    ]);

    const data: INotification[] = docs.map((doc) => mapNotificationDoc(doc));

    return {
      data,
      ...PaginationUtil.metadata(total, { page, limit }),
    };
  }

  /**
   * Get unread notification badge counter
   */
  async getUnreadCount(userId: string): Promise<number> {
    return this.notificationModel
      .countDocuments({ recipientId: userId, read: false })
      .exec();
  }

  /**
   * Mark a single notification as read
   */
  async markAsRead(
    userId: string,
    notificationId: string,
  ): Promise<OperationResult<INotification>> {
    if (!Types.ObjectId.isValid(notificationId)) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST, {
        id: notificationId,
      });
    }

    const doc = await this.notificationModel
      .findOneAndUpdate(
        { _id: new Types.ObjectId(notificationId), recipientId: userId },
        { read: true, readAt: new Date() },
        { returnDocument: 'after' },
      )
      .exec();

    if (!doc) {
      throw new NotFoundAppException(ErrorCode.NOTIFICATION_NOT_FOUND, {
        id: notificationId,
      });
    }

    const unreadCount = await this.getUnreadCount(userId);
    this.notificationsGateway.emitUnreadCount(userId, unreadCount);

    return operationResult(
      mapNotificationDoc(doc),
      SuccessCode.NOTIFICATION_MARKED_READ,
    );
  }

  /**
   * Mark all unread notifications as read for current user
   */
  async markAllAsRead(
    userId: string,
  ): Promise<OperationResult<{ modifiedCount: number }>> {
    const res = await this.notificationModel
      .updateMany(
        { recipientId: userId, read: false },
        { read: true, readAt: new Date() },
      )
      .exec();

    this.notificationsGateway.emitUnreadCount(userId, 0);

    return operationResult(
      { modifiedCount: res.modifiedCount },
      SuccessCode.NOTIFICATIONS_ALL_MARKED_READ,
    );
  }

  /** Signs the connected apps of this person out. */
  terminateUserSession(userId: string, reason: SessionEndReason): void {
    this.notificationsGateway.terminateSession(userId, reason);
  }

  /** Signs out the app of one sign-in only. */
  terminateDeviceSession(
    userId: string,
    sessionId: string,
    reason: SessionEndReason,
  ): void {
    this.notificationsGateway.terminateDeviceSession(userId, sessionId, reason);
  }
}
