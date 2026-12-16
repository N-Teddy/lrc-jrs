import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import axios from 'axios';
import { AppConfigService } from '../../../../core/config/config.service';
import { ChannelRegistryService } from '../../channel-registry.service';
import { PushDeviceService } from '../../push-device.service';
import type {
  ChannelPayload,
  INotificationChannel,
} from '../channel.interface';
import { isExpoPushToken } from './expo-push-token.util';
import { notificationText } from './notification-text.util';

interface ExpoPushMessage {
  to: string;
  sound?: 'default' | null;
  title?: string;
  body: string;
  data?: Record<string, unknown>;
  priority?: 'default' | 'normal' | 'high';
  badge?: number;
  channelId?: string;
}

interface ExpoPushTicket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: {
    error?:
      | 'DeviceNotRegistered'
      | 'MessageTooBig'
      | 'MessageRateExceeded'
      | string;
  };
}

@Injectable()
export class ExpoPushChannel implements INotificationChannel, OnModuleInit {
  readonly type = 'push' as const;

  private readonly logger = new Logger(ExpoPushChannel.name);
  private readonly expoApiUrl: string;

  constructor(
    private readonly registry: ChannelRegistryService,
    configService: AppConfigService,
    private readonly pushDevices: PushDeviceService,
  ) {
    this.expoApiUrl = configService.push.expoApiUrl;
  }

  onModuleInit(): void {
    this.registry.register(this);
  }

  async deliver(payload: ChannelPayload): Promise<boolean> {
    const tokens = (payload.recipientPushTokens ?? []).filter(isExpoPushToken);
    if (tokens.length === 0) return true; // nothing to do — not a failure

    const locale = payload.recipientLocale;
    const title = notificationText(
      payload.titleKey,
      payload.titleParams,
      locale,
    );
    const body = notificationText(payload.bodyKey, payload.bodyParams, locale);
    const messages: ExpoPushMessage[] = tokens.map((token) => ({
      to: token,
      title,
      body,
      sound: 'default',
      data: {
        action: payload.action,
        resource: payload.resource,
        titleParams: payload.titleParams,
        bodyParams: payload.bodyParams,
      },
    }));

    await this.sendBatch(messages);
    return true;
  }

  private async sendBatch(messages: ExpoPushMessage[]): Promise<void> {
    // Expo recommends batches of ≤100
    const BATCH_SIZE = 100;
    for (let i = 0; i < messages.length; i += BATCH_SIZE) {
      const batch = messages.slice(i, i + BATCH_SIZE);
      await this.sendSingleBatch(batch);
    }
  }

  private async sendSingleBatch(messages: ExpoPushMessage[]): Promise<void> {
    try {
      const response = await axios.post<{ data: ExpoPushTicket[] }>(
        this.expoApiUrl,
        messages,
        {
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'Accept-Encoding': 'gzip, deflate',
          },
          timeout: 10_000,
        },
      );

      const tickets = response.data?.data ?? [];
      const invalidTokens: string[] = [];

      tickets.forEach((ticket, idx) => {
        if (ticket.status === 'error') {
          this.logger.warn(
            `Push delivery error: ${ticket.message} (${ticket.details?.error})`,
          );
          if (ticket.details?.error === 'DeviceNotRegistered') {
            const recipient = messages[idx]?.to;
            if (typeof recipient === 'string') {
              invalidTokens.push(recipient);
            }
          }
        }
      });

      if (invalidTokens.length > 0) {
        await this.pushDevices.prune(invalidTokens);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Expo push batch delivery failed: ${msg}`);
    }
  }
}
