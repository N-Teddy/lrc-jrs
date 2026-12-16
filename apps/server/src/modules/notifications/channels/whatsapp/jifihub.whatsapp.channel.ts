import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { AppConfigService } from '../../../../core/config/config.service';
import { PhoneSanitizer } from '../../../../core/utils/phone-sanitizer.util';
import { TemplateLoaderUtil } from '../../../../core/utils/template-loader.util';
import type { Locale, MessageTemplate } from '../message-template.interface';

interface JiFiContactResponse {
  data?: { exists: boolean };
}

interface JiFiSendMessageResponse {
  success: boolean;
}

@Injectable()
export class JifiHubWhatsAppChannel {
  private readonly logger = new Logger(JifiHubWhatsAppChannel.name);
  private readonly baseUrl: string;
  private readonly request: {
    headers: Record<string, string>;
    timeout: number;
  };

  constructor(private readonly configService: AppConfigService) {
    const { apiBaseUrl, apiKey } = configService.whatsapp;
    this.baseUrl = apiBaseUrl.trim().replace(/\/+$/, '');

    // The key is often pasted with quotes or its "Bearer " prefix.
    const key = apiKey
      .trim()
      .replace(/^["']|["']$/g, '')
      .replace(/^Bearer /, '')
      .trim();
    this.request = {
      headers: {
        Authorization: `Bearer ${key}`,
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'application/json, text/plain, */*',
      },
      timeout: 10_000,
    };
  }

  async sendTemplate(
    to: string,
    template: MessageTemplate,
    locale: Locale = 'fr',
  ): Promise<boolean> {
    return this.sendText(
      to,
      TemplateLoaderUtil.render(
        `whatsapp/${template.type}.${locale}.txt`,
        template.data,
      ),
    );
  }

  /** Whether the number has a WhatsApp account. */
  async checkContact(phoneNumber: string): Promise<boolean> {
    const sanitized = PhoneSanitizer.toInternationalDigits(phoneNumber);
    if (!sanitized) return false;

    try {
      const response = await axios.get<JiFiContactResponse>(
        `${this.baseUrl}/contacts/${sanitized}`,
        this.request,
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
    const masked = PhoneSanitizer.maskPhoneNumber(sanitized);

    const mode = this.configService.whatsapp.deliveryMode;
    const shouldDeliver =
      mode === 'live' ||
      (mode === 'auto' && this.configService.app.nodeEnv === 'production');
    if (!shouldDeliver) {
      this.logger.log(`[DEV MODE] WhatsApp message suppressed for ${masked}`);
      return true;
    }

    try {
      const response = await axios.post<JiFiSendMessageResponse>(
        `${this.baseUrl}/messages/text`,
        { to: sanitized, text },
        this.request,
      );
      const sent = response.data?.success === true;
      if (sent) this.logger.log(`WhatsApp message dispatched to ${masked}`);
      return sent;
    } catch (error: unknown) {
      const status = axios.isAxiosError(error)
        ? error.response?.status
        : undefined;
      this.logger.error(
        `WhatsApp dispatch failed for ${masked}${status ? ` (HTTP ${status})` : ''}`,
      );
      return false;
    }
  }
}
