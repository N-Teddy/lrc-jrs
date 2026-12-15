import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import axios from 'axios';
import { type Model } from 'mongoose';
import { AppConfigService } from '../../../../core/config/config.service';
import { User, type UserDocument } from '../../../../database/schemas';
import { ChannelRegistryService } from '../../channel-registry.service';
import type {
  ChannelPayload,
  INotificationChannel,
} from '../channel.interface';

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

/** Callback invoked after batch delivery to allow callers to prune invalid tokens. */
export type InvalidTokenHandler = (
  invalidTokens: string[],
) => Promise<void> | void;

@Injectable()
export class ExpoPushChannel implements INotificationChannel, OnModuleInit {
  readonly type = 'push' as const;

  private readonly logger = new Logger(ExpoPushChannel.name);
  private readonly expoApiUrl: string;
  private invalidTokenHandler?: InvalidTokenHandler;

  constructor(
    private readonly registry: ChannelRegistryService,
    configService: AppConfigService,
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
  ) {
    this.expoApiUrl = configService.push.expoApiUrl;
  }

  onModuleInit(): void {
    this.registry.register(this);
    this.setInvalidTokenHandler(async (tokens) => {
      await this.users
        .updateMany(
          { 'pushTokens.token': { $in: tokens } },
          { $pull: { pushTokens: { token: { $in: tokens } } } },
        )
        .exec();
    });
  }

  /**
   * Register a handler that is called after batch delivery with any tokens
   * that Expo reports as DeviceNotRegistered. The handler should prune them
   * from the user document.
   */
  setInvalidTokenHandler(handler: InvalidTokenHandler): void {
    this.invalidTokenHandler = handler;
  }

  async deliver(payload: ChannelPayload): Promise<boolean> {
    const tokens = (payload.recipientPushTokens ?? []).filter((t) =>
      this.isValidToken(t),
    );
    if (tokens.length === 0) return true; // nothing to do — not a failure

    const messages: ExpoPushMessage[] = tokens.map((token) => ({
      to: token,
      title: payload.titleKey,
      body: payload.bodyKey,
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

  isValidToken(token: string): boolean {
    return (
      typeof token === 'string' &&
      (((token.startsWith('ExponentPushToken[') ||
        token.startsWith('ExpoPushToken[')) &&
        token.endsWith(']')) ||
        /^[a-z\d]{8}-[a-z\d]{4}-[a-z\d]{4}-[a-z\d]{4}-[a-z\d]{12}$/i.test(
          token,
        ))
    );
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

      if (invalidTokens.length > 0 && this.invalidTokenHandler) {
        await this.invalidTokenHandler(invalidTokens);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Expo push batch delivery failed: ${msg}`);
    }
  }
}
