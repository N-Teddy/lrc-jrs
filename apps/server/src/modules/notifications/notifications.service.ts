import {
  ErrorCode,
  type INotification,
  type NotificationQueryDto,
  type OperationResult,
  operationResult,
  PaginationUtil,
  type RegisterPushTokenDto,
  SuccessCode,
} from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, type QueryFilter, Types } from 'mongoose';
import {
  BadRequestAppException,
  NotFoundAppException,
} from '../../core/exceptions/app.exception';
import { User, type UserDocument } from '../../database/schemas';
import {
  Notification,
  type NotificationDocument,
} from '../../database/schemas/notification.schema';
import { InAppGateway } from './channels/in-app/in-app.gateway';
import { mapNotificationDoc } from './notification.mapper';
import { PushNotificationService } from './push-notification.service';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<NotificationDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly notificationsGateway: InAppGateway,
    private readonly pushNotificationService: PushNotificationService,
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

  /**
   * Register push notification token for device
   */
  async registerPushToken(
    userId: string,
    dto: RegisterPushTokenDto,
  ): Promise<OperationResult<{ success: boolean }>> {
    if (
      !dto.token ||
      !this.pushNotificationService.isExpoPushToken(dto.token)
    ) {
      throw new BadRequestAppException(ErrorCode.PUSH_TOKEN_INVALID, {
        token: dto.token,
      });
    }

    // Pull any existing identical token across any user to avoid duplicates
    await this.userModel
      .updateMany(
        { 'pushTokens.token': dto.token },
        { $pull: { pushTokens: { token: dto.token } } },
      )
      .exec();

    // Push token to current user
    await this.userModel
      .findByIdAndUpdate(new Types.ObjectId(userId), {
        $push: {
          pushTokens: {
            token: dto.token,
            platform: dto.platform,
            deviceName: dto.deviceName,
            updatedAt: new Date(),
          },
        },
      })
      .exec();

    return operationResult(
      { success: true },
      SuccessCode.PUSH_TOKEN_REGISTERED,
    );
  }

  /**
   * Remove push notification token (e.g. on logout)
   */
  async removePushToken(
    userId: string,
    token: string,
  ): Promise<OperationResult<{ success: boolean }>> {
    await this.userModel
      .findByIdAndUpdate(new Types.ObjectId(userId), {
        $pull: { pushTokens: { token } },
      })
      .exec();

    return operationResult({ success: true }, SuccessCode.PUSH_TOKEN_REMOVED);
  }

  /**
   * Terminate active socket session for a user whose access was revoked
   */
  terminateUserSession(userId: string, reason = 'ACCESS_REVOKED'): void {
    this.notificationsGateway.terminateSession(userId, reason);
  }
}
