import type {
  INotification,
  NotificationAction,
  NotificationLevel,
  NotificationResource,
} from '@jrs/shared';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model } from 'mongoose';
import {
  Notification,
  type NotificationDocument,
} from '../../../../database/schemas/notification.schema';
import { ChannelRegistryService } from '../../channel-registry.service';
import type {
  ChannelPayload,
  INotificationChannel,
} from '../channel.interface';
import { InAppGateway } from './in-app.gateway';

@Injectable()
export class InAppChannel implements INotificationChannel, OnModuleInit {
  readonly type = 'in-app' as const;

  private readonly logger = new Logger(InAppChannel.name);

  constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<NotificationDocument>,
    private readonly gateway: InAppGateway,
    private readonly registry: ChannelRegistryService,
  ) {}

  onModuleInit(): void {
    this.registry.register(this);
  }

  /**
   * Persists one notification document and emits it over WebSocket.
   * Called once per recipient by NotificationDispatchService.
   */
  async deliver(payload: ChannelPayload): Promise<boolean> {
    if (!payload.recipientId) return false;
    try {
      const doc = await this.notificationModel.create({
        recipientId: payload.recipientId,
        townId: payload.resource?.townId,
        level: payload.level,
        action: payload.action,
        titleKey: payload.titleKey,
        titleParams: payload.titleParams,
        bodyKey: payload.bodyKey,
        bodyParams: payload.bodyParams,
        resource: payload.resource,
        read: false,
      });

      const mapped: INotification = {
        _id: doc._id.toString(),
        recipientId: payload.recipientId,
        townId: doc.townId,
        level: doc.level as NotificationLevel,
        action: doc.action as NotificationAction,
        titleKey: doc.titleKey,
        titleParams: doc.titleParams as
          | Record<string, string | number>
          | undefined,
        bodyKey: doc.bodyKey,
        bodyParams: doc.bodyParams as
          | Record<string, string | number>
          | undefined,
        resource: doc.resource as unknown as NotificationResource | undefined,
        read: false,
        createdAt: doc.createdAt?.toISOString() ?? new Date().toISOString(),
      };

      this.gateway.emitToUser(payload.recipientId, mapped);
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `Failed to persist in-app notification for ${payload.recipientId}: ${msg}`,
      );
      return false;
    }
  }
}
