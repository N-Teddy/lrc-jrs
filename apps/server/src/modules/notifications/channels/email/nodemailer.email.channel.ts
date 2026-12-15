import * as fs from 'node:fs';
import * as path from 'node:path';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { AppConfigService } from '../../../../core/config/config.service';
import { TemplateLoaderUtil } from '../../../../core/utils/template-loader.util';
import { ChannelRegistryService } from '../../channel-registry.service';
import type { ChannelPayload } from '../channel.interface';
import type { IEmailChannel } from './email.channel.interface';

@Injectable()
export class NodemailerEmailChannel implements IEmailChannel, OnModuleInit {
  readonly type = 'email' as const;

  private readonly logger = new Logger(NodemailerEmailChannel.name);
  private transporter: nodemailer.Transporter | null = null;
  private readonly fromAddress: string;

  constructor(
    private readonly configService: AppConfigService,
    private readonly registry: ChannelRegistryService,
  ) {
    const { nodeEnv } = configService.app;
    const {
      host,
      port: smtpPort,
      secure,
      user,
      pass,
      from,
    } = configService.smtp;

    const isDev = nodeEnv !== 'production';
    const isMaildev = host === 'localhost' || host === '127.0.0.1';

    this.fromAddress = from;

    if (!isDev && isMaildev) {
      this.logger.warn(
        '⚠️  SMTP_HOST is set to localhost in a production environment. Please configure an external SMTP provider.',
      );
    }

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

    if (isMaildev) {
      this.logger.log(
        `📧 [Maildev] Configured SMTP on ${host}:${smtpPort} (Webmail UI at http://localhost:1080)`,
      );
    }
  }

  async onModuleInit(): Promise<void> {
    this.registry.register(this);
    this.ensureBrandingAssets();

    if (this.transporter) {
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
  }

  async deliver(payload: ChannelPayload): Promise<boolean> {
    if (!payload.recipientEmail) return false;
    if (payload.deliveryTemplate?.type === 'password-reset-otp') {
      return this.sendPasswordResetOtp(
        payload.recipientEmail,
        payload.deliveryTemplate.data,
      );
    }
    if (payload.deliveryTemplate?.type === 'temporary-password') {
      return this.sendTemporaryPassword(
        payload.recipientEmail,
        payload.deliveryTemplate.data,
        payload.recipientLocale,
      );
    }
    if (payload.deliveryTemplate?.type === 'access-revoked') {
      return this.sendAccessRevoked(
        payload.recipientEmail,
        payload.deliveryTemplate.data,
        payload.recipientLocale,
      );
    }
    if (!payload.renderedBody) return false;
    return this.sendRaw({
      to: payload.recipientEmail,
      subject: payload.titleKey, // listener should set a rendered subject via renderedBody split or separate field
      html: payload.renderedBody,
    });
  }

  async sendPasswordResetOtp(
    to: string,
    data: { fullName: string; code: string; expiresInMinutes: number },
  ): Promise<boolean> {
    const host =
      this.configService.media.appUrl ??
      `http://localhost:${this.configService.app.port}`;
    const logoUrl = `${host}/uploads/branding/logo.png`;
    const loginUrl = `lrc-jrs://reset-password?code=${encodeURIComponent(data.code)}&email=${encodeURIComponent(to)}`;
    const html = TemplateLoaderUtil.render('emails/password-reset.hbs', {
      ...data,
      logoUrl,
      loginUrl,
    });
    return this.sendRaw({
      to,
      subject: 'Réinitialisation de votre mot de passe - LRC JRS',
      html,
    });
  }

  async sendTemporaryPassword(
    to: string,
    data: { fullName: string; tempPassword: string; expiresInHours: number },
    locale: 'fr' | 'en' = 'fr',
  ): Promise<boolean> {
    const host =
      this.configService.media.appUrl ??
      `http://localhost:${this.configService.app.port}`;
    const logoUrl = `${host}/uploads/branding/logo.png`;
    const loginUrl = `lrc-jrs://login?email=${encodeURIComponent(to)}`;
    const template =
      locale === 'en'
        ? 'emails/temporary-password.en.hbs'
        : 'emails/temporary-password.hbs';
    const html = TemplateLoaderUtil.render(template, {
      ...data,
      logoUrl,
      loginUrl,
    });
    const subject =
      locale === 'en'
        ? 'Welcome to LRC JRS - Your temporary access credentials'
        : 'Bienvenue sur LRC JRS - Vos accès temporaires';
    return this.sendRaw({ to, subject, html });
  }

  private sendAccessRevoked(
    to: string,
    data: { fullName: string },
    locale: 'fr' | 'en' = 'fr',
  ): Promise<boolean> {
    const host =
      this.configService.media.appUrl ??
      `http://localhost:${this.configService.app.port}`;
    const isEnglish = locale === 'en';
    return this.sendRaw({
      to,
      subject: isEnglish
        ? 'Your LRC JRS access has been turned off'
        : 'Votre accès à LRC JRS a été désactivé',
      html: TemplateLoaderUtil.render(
        isEnglish
          ? 'emails/access-revoked.en.hbs'
          : 'emails/access-revoked.hbs',
        { ...data, logoUrl: `${host}/uploads/branding/logo.png` },
      ),
    });
  }

  private async sendRaw(options: {
    to: string;
    subject: string;
    html: string;
  }): Promise<boolean> {
    if (!this.transporter) {
      this.logger.log('[STUB EMAIL] Message suppressed');
      return true;
    }

    try {
      await this.transporter.sendMail({
        from: this.fromAddress,
        to: options.to,
        subject: options.subject,
        html: options.html,
      });
      this.logger.log('Email dispatched');
      return true;
    } catch {
      this.logger.error('Email dispatch failed');
      return false;
    }
  }

  private ensureBrandingAssets(): void {
    try {
      const brandingDir = path.join(process.cwd(), 'uploads', 'branding');
      if (!fs.existsSync(brandingDir)) {
        fs.mkdirSync(brandingDir, { recursive: true });
      }

      const targetLogo = path.join(brandingDir, 'logo.png');
      if (!fs.existsSync(targetLogo)) {
        const candidates = [
          path.resolve(process.cwd(), 'templates/emails/assets/logo.png'),
          path.resolve(
            process.cwd(),
            'apps/server/templates/emails/assets/logo.png',
          ),
          path.resolve(__dirname, '../../templates/emails/assets/logo.png'),
          path.resolve(__dirname, '../../../templates/emails/assets/logo.png'),
        ];
        for (const candidate of candidates) {
          if (fs.existsSync(candidate)) {
            fs.copyFileSync(candidate, targetLogo);
            break;
          }
        }
      }
    } catch (err) {
      this.logger.warn(`Could not sync email logo asset: ${err}`);
    }
  }
}
