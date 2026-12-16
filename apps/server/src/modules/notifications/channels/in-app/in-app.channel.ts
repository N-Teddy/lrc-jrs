import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model } from 'mongoose';
import {
  Notification,
  type NotificationDocument,
} from '../../../../database/schemas/notification.schema';
import { mapNotificationDoc } from '../../notification.mapper';
import type { AppMessage } from '../app-message.interface';
import { InAppGateway } from './in-app.gateway';

@Injectable()
export class InAppChannel {
  constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<NotificationDocument>,
    private readonly gateway: InAppGateway,
  ) {}

  /** Saves the notification for one person, then shows it if they're online. */
  async deliver(recipientId: string, message: AppMessage): Promise<void> {
    const doc = await this.notificationModel.create({
      ...message,
      recipientId,
      townId: message.resource?.townId,
      read: false,
    });
    this.gateway.emitToUser(recipientId, mapNotificationDoc(doc));
  }
}
