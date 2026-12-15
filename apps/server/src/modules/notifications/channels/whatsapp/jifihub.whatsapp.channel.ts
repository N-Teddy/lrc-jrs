import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import axios from 'axios';
import { AppConfigService } from '../../../../core/config/config.service';
import { PhoneSanitizer } from '../../../../core/utils/phone-sanitizer.util';
import { TemplateLoaderUtil } from '../../../../core/utils/template-loader.util';
import { ChannelRegistryService } from '../../channel-registry.service';
import type { ChannelPayload } from '../channel.interface';
import type { IWhatsAppChannel } from './whatsapp.channel.interface';

interface JiFiContactResponse {
  success: boolean;
  data?: { number: string; exists: boolean; quotaConsumed: boolean };
  error?: string;
}

interface JiFiSendMessageResponse {
  success: boolean;
  data?: { message: string | null };
  meta?: { quota: { remaining: number; limit: number; resetAt: string } };
  error?: string;
}

@Injectable()
export class JifiHubWhatsAppChannel implements IWhatsAppChannel, OnModuleInit {
  readonly type = 'whatsapp' as const;

  private readonly logger = new Logger(JifiHubWhatsAppChannel.name);
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(
    private readonly configService: AppConfigService,
    private readonly registry: ChannelRegistryService,
  ) {
    this.baseUrl = configService.whatsapp.apiBaseUrl.trim().replace(/\/+$/, '');

    const rawKey = configService.whatsapp.apiKey
      .trim()
      .replace(/^["']|["']$/g, '');

    this.apiKey = rawKey.startsWith('Bearer ')
      ? rawKey.slice(7).trim()
      : rawKey;
  }

  onModuleInit(): void {
    this.registry.register(this);
  }

  async deliver(payload: ChannelPayload): Promise<boolean> {
    if (!payload.recipientPhone) return false;
    if (payload.deliveryTemplate?.type === 'password-reset-otp') {
      return this.sendPasswordResetOtp(
        payload.recipientPhone,
        payload.deliveryTemplate.data,
      );
    }
    if (payload.deliveryTemplate?.type === 'temporary-password') {
      return this.sendTemporaryPassword(
        payload.recipientPhone,
        payload.deliveryTemplate.data,
        payload.recipientLocale,
      );
    }
    if (payload.deliveryTemplate?.type === 'access-revoked') {
      const locale = payload.recipientLocale === 'en' ? 'en' : 'fr';
      return this.sendText(
        payload.recipientPhone,
        TemplateLoaderUtil.render(
          `whatsapp/access-revoked.${locale}.txt`,
          payload.deliveryTemplate.data,
        ),
      );
    }
    if (!payload.renderedBody) return false;
    return this.sendText(payload.recipientPhone, payload.renderedBody);
  }

  async checkContact(phoneNumber: string): Promise<boolean> {
    const sanitized = PhoneSanitizer.toInternationalDigits(phoneNumber);
    if (!sanitized) return false;

    try {
      const response = await axios.get<JiFiContactResponse>(
        `${this.baseUrl}/contacts/${sanitized}`,
        {
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            Accept: 'application/json, text/plain, */*',
          },
          timeout: 10_000,
        },
      );
      return response.data?.data?.exists === true;
    } catch {
      this.logger.warn(
        `WhatsApp contact check failed for ${PhoneSanitizer.maskPhoneNumber(sanitized)}`,
      );
      return false;
    }
  }

  async sendText(to: string, text: string): Promise<boolean> {
    const sanitized = PhoneSanitizer.toInternationalDigits(to);
    if (!sanitized) {
      this.logger.error(
        'Cannot send WhatsApp message: empty destination number',
      );
      return false;
    }

    const mode = this.configService.whatsapp.deliveryMode;
    const shouldDeliver =
      mode === 'live' ||
      (mode === 'auto' && this.configService.app.nodeEnv === 'production');
    if (!shouldDeliver) {
      this.logger.log(
        `[DEV MODE] WhatsApp message suppressed for ${PhoneSanitizer.maskPhoneNumber(sanitized)}`,
      );
      return true;
    }

    try {
      const response = await axios.post<JiFiSendMessageResponse>(
        `${this.baseUrl}/messages/text`,
        { to: sanitized, text },
        {
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            Accept: 'application/json, text/plain, */*',
          },
          timeout: 10_000,
        },
      );

      const ok = response.data?.success === true;
      if (ok) {
        this.logger.log(
          `WhatsApp message dispatched to ${PhoneSanitizer.maskPhoneNumber(sanitized)}`,
        );
      }
      return ok;
    } catch (err: unknown) {
      const error = err as { response?: { status?: number } };
      this.logger.error(
        `WhatsApp dispatch failed for ${PhoneSanitizer.maskPhoneNumber(sanitized)}${error.response?.status ? ` (HTTP ${error.response.status})` : ''}`,
      );
      return false;
    }
  }

  async sendPasswordResetOtp(
    to: string,
    data: { fullName: string; code: string; expiresInMinutes: number },
  ): Promise<boolean> {
    const message = TemplateLoaderUtil.render(
      'whatsapp/password-reset.txt',
      data,
    );
    return this.sendText(to, message);
  }

  async sendTemporaryPassword(
    to: string,
    data: { fullName: string; tempPassword: string; expiresInHours: number },
    locale: 'fr' | 'en' = 'fr',
  ): Promise<boolean> {
    const template =
      locale === 'en'
        ? 'whatsapp/temporary-password.en.txt'
        : 'whatsapp/temporary-password.fr.txt';
    const message = TemplateLoaderUtil.render(template, data);
    return this.sendText(to, message);
  }
}
