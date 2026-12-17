import * as fs from 'node:fs';
import * as path from 'node:path';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { AppConfigService } from '../../../../core/config/config.service';
import { resolveUploadDir } from '../../../../core/config/upload-dir';
import { TemplateLoaderUtil } from '../../../../core/utils/template-loader.util';
import type { Locale, MessageTemplate } from '../message-template.interface';
import { EMAIL_GREETING, emailText } from './email-text';

/**
 * What the app opens from an email's button. It follows the "#" of the page
 * address, so the code never reaches server or proxy logs.
 */
function appScreen(to: string, template: MessageTemplate): string {
  const email = encodeURIComponent(to);
  return template.type === 'password-reset'
    ? `reset-password?code=${encodeURIComponent(template.data.code)}&email=${email}`
    : `login?email=${email}`;
}

@Injectable()
export class NodemailerEmailChannel implements OnModuleInit {
  private readonly logger = new Logger(NodemailerEmailChannel.name);
  private readonly transporter: nodemailer.Transporter;
  private readonly serverUrl: string;

  constructor(private readonly configService: AppConfigService) {
    const { nodeEnv, port } = configService.app;
    const { host, port: smtpPort, secure, user, pass } = configService.smtp;
    const isMaildev = host === 'localhost' || host === '127.0.0.1';

    this.serverUrl = configService.media.appUrl ?? `http://localhost:${port}`;
    this.transporter = nodemailer.createTransport({
      host,
      port: smtpPort,
      secure,
      ignoreTLS: isMaildev,
      auth: user && pass ? { user, pass } : undefined,
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 30_000,
    });

    if (isMaildev && nodeEnv === 'production') {
      this.logger.warn(
        '⚠️  SMTP_HOST is set to localhost in a production environment. Please configure an external SMTP provider.',
      );
    } else if (isMaildev) {
      this.logger.log(
        `📧 [Maildev] Configured SMTP on ${host}:${smtpPort} (Webmail UI at http://localhost:1080)`,
      );
    }
  }

  async onModuleInit(): Promise<void> {
    this.publishLogo();
    try {
      await this.transporter.verify();
      this.logger.log('SMTP connection verified successfully.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `SMTP verification failed: ${msg}. If using Maildev, ensure it is running ("maildev").`,
      );
    }
  }

  async sendTemplate(
    to: string,
    template: MessageTemplate,
    locale: Locale = 'fr',
  ): Promise<boolean> {
    const { subject, ...text } = emailText(template, locale);
    const html = TemplateLoaderUtil.render('emails/layout.hbs', {
      ...text,
      locale,
      greeting: EMAIL_GREETING[locale],
      fullName: template.data.fullName,
      logoUrl: `${this.serverUrl}/uploads/branding/logo.png`,
      // A web page, because mail readers remove `lrc-jrs://` links.
      appLink: `${this.serverUrl}/open-app?lang=${locale}#${appScreen(to, template)}`,
    });
    try {
      await this.transporter.sendMail({
        from: this.configService.smtp.from,
        to,
        subject,
        html,
      });
      this.logger.log('Email dispatched');
      return true;
    } catch {
      this.logger.error('Email dispatch failed');
      return false;
    }
  }

  /** Emails load the logo from the public uploads folder. */
  private publishLogo(): void {
    try {
      const target = path.join(
        resolveUploadDir(this.configService.media),
        'branding/logo.png',
      );
      if (fs.existsSync(target)) return;
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(
        TemplateLoaderUtil.resolvePath('emails/assets/logo.png'),
        target,
      );
    } catch (err) {
      this.logger.warn(`Could not sync email logo asset: ${err}`);
    }
  }
}
