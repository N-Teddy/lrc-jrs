import * as fs from 'node:fs';
import * as path from 'node:path';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { AppConfigService } from '../../../../core/config/config.service';
import { TemplateLoaderUtil } from '../../../../core/utils/template-loader.util';
import type { Locale, MessageTemplate } from '../message-template.interface';

const SUBJECTS: Record<MessageTemplate['type'], Record<Locale, string>> = {
  'password-reset': {
    fr: 'Réinitialisation de votre mot de passe - LRC JRS',
    en: 'Reset your password - LRC JRS',
  },
  'temporary-password': {
    fr: 'Bienvenue sur LRC JRS - Vos accès temporaires',
    en: 'Welcome to LRC JRS - Your temporary access credentials',
  },
  'access-revoked': {
    fr: 'Votre accès à LRC JRS a été désactivé',
    en: 'Your LRC JRS access has been turned off',
  },
};

/** The link behind an email's button. */
function appLink(to: string, template: MessageTemplate): string {
  const email = encodeURIComponent(to);
  return template.type === 'password-reset'
    ? `lrc-jrs://reset-password?code=${encodeURIComponent(template.data.code)}&email=${email}`
    : `lrc-jrs://login?email=${email}`;
}

@Injectable()
export class NodemailerEmailChannel implements OnModuleInit {
  private readonly logger = new Logger(NodemailerEmailChannel.name);
  private readonly transporter: nodemailer.Transporter;
  private readonly logoUrl: string;

  constructor(private readonly configService: AppConfigService) {
    const { nodeEnv, port } = configService.app;
    const { host, port: smtpPort, secure, user, pass } = configService.smtp;
    const isMaildev = host === 'localhost' || host === '127.0.0.1';

    this.logoUrl = `${configService.media.appUrl ?? `http://localhost:${port}`}/uploads/branding/logo.png`;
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
    const html = TemplateLoaderUtil.render(
      `emails/${template.type}.${locale}.hbs`,
      {
        ...template.data,
        logoUrl: this.logoUrl,
        loginUrl: appLink(to, template),
      },
    );
    try {
      await this.transporter.sendMail({
        from: this.configService.smtp.from,
        to,
        subject: SUBJECTS[template.type][locale],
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
      const target = path.join(process.cwd(), 'uploads/branding/logo.png');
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
