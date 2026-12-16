import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { AppConfigService } from '../../../../core/config/config.service';
import { PushDeviceService } from '../../push-device.service';
import type { AppMessage } from '../app-message.interface';
import type { Locale } from '../message-template.interface';
import { isExpoPushToken } from './expo-push-token.util';
import { notificationText } from './notification-text.util';

interface ExpoPushTicket {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

@Injectable()
export class ExpoPushChannel {
  private readonly logger = new Logger(ExpoPushChannel.name);
  private readonly expoApiUrl: string;

  constructor(
    configService: AppConfigService,
    private readonly pushDevices: PushDeviceService,
  ) {
    this.expoApiUrl = configService.push.expoApiUrl;
  }

  /** Sends a banner to every device of one person, in their language. */
  async deliver(
    deviceTokens: string[],
    message: AppMessage,
    locale?: Locale,
  ): Promise<void> {
    const tokens = deviceTokens.filter(isExpoPushToken);
    if (tokens.length === 0) return;

    const { action, resource, titleParams, bodyParams } = message;
    const banner = {
      title: notificationText(message.titleKey, titleParams, locale),
      body: notificationText(message.bodyKey, bodyParams, locale),
      sound: 'default',
      data: { action, resource, titleParams, bodyParams },
    };
    const response = await axios.post<{ data?: ExpoPushTicket[] }>(
      this.expoApiUrl,
      tokens.map((to) => ({ to, ...banner })),
      { headers: { Accept: 'application/json' }, timeout: 10_000 },
    );

    const rejected: string[] = [];
    (response.data?.data ?? []).forEach((ticket, index) => {
      if (ticket.status !== 'error') return;
      const reason = ticket.details?.error;
      this.logger.warn(`Push delivery error: ${ticket.message} (${reason})`);
      const token = tokens[index];
      if (reason === 'DeviceNotRegistered' && token) rejected.push(token);
    });
    if (rejected.length > 0) await this.pushDevices.prune(rejected);
  }
}
