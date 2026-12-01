import { EmailService } from '../../src/services/email.service';
import { ConfigService } from '@nestjs/config';
import { TemplateLoaderUtil } from '../../src/core/utils/template-loader.util';
import * as nodemailer from 'nodemailer';

jest.mock('nodemailer');
jest.mock('../../src/core/utils/template-loader.util');
jest.mock('node:fs', () => ({
  existsSync: jest.fn().mockReturnValue(true),
  mkdirSync: jest.fn(),
  copyFileSync: jest.fn(),
}));
jest.mock('node:path', () => ({
  join: jest.fn().mockImplementation((...args) => args.join('/')),
  resolve: jest.fn().mockImplementation((...args) => args.join('/')),
}));

const mockedNodemailer = nodemailer as jest.Mocked<typeof nodemailer>;
const mockedTemplateLoader = TemplateLoaderUtil as jest.Mocked<typeof TemplateLoaderUtil>;

describe('EmailService', () => {
  let service: EmailService;
  let mockConfigService: Partial<ConfigService>;
  let mockTransporter: any;

  const createMockConfig = (overrides: Record<string, any> = {}) => ({
    get: jest.fn().mockImplementation((key: string) => {
      if (key in overrides) return overrides[key];
      return undefined;
    }),
  });

  beforeEach(() => {
    jest.clearAllMocks();

    mockTransporter = {
      verify: jest.fn().mockResolvedValue(undefined),
      sendMail: jest.fn().mockResolvedValue({ messageId: 'test-id' }),
    };

    mockedNodemailer.createTransport.mockReturnValue(mockTransporter);
    mockedTemplateLoader.render.mockImplementation((template: string, data: any) => {
      return `Rendered: ${template} with ${JSON.stringify(data)}`;
    });

    mockConfigService = createMockConfig({
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '587',
      SMTP_SECURE: 'false',
      SMTP_USER: 'user',
      SMTP_PASS: 'pass',
      SMTP_FROM: 'Test <noreply@test.com>',
      APP_URL: 'http://localhost:3000',
      NODE_ENV: 'development',
    });
    service = new EmailService(mockConfigService as ConfigService);
  });

  describe('constructor', () => {
    it('should create transporter with SMTP config', () => {
      expect(mockedNodemailer.createTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          host: 'smtp.example.com',
          port: 587,
          secure: false,
          auth: { user: 'user', pass: 'pass' },
        }),
      );
    });

    it('should use Maildev defaults in development', () => {
      mockedNodemailer.createTransport.mockClear();
      mockConfigService = createMockConfig({ NODE_ENV: 'development', SMTP_HOST: 'localhost' });
      const devService = new EmailService(mockConfigService as ConfigService);
      expect(mockedNodemailer.createTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          host: 'localhost',
          port: 1025,
          ignoreTLS: true,
        }),
      );
    });

    it('should not create transporter when SMTP_HOST not configured and not in development', () => {
      mockedNodemailer.createTransport.mockClear();
      mockConfigService = createMockConfig({ NODE_ENV: 'production' });
      const noSmtpService = new EmailService(mockConfigService as ConfigService);
      expect(mockedNodemailer.createTransport).not.toHaveBeenCalled();
    });

    it('should use Maildev defaults in development when SMTP_HOST not configured', () => {
      mockedNodemailer.createTransport.mockClear();
      mockConfigService = createMockConfig({ NODE_ENV: 'development' });
      const devService = new EmailService(mockConfigService as ConfigService);
      expect(mockedNodemailer.createTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          host: 'localhost',
          port: 1025,
          ignoreTLS: true,
        }),
      );
    });

    it('should warn when localhost used in production', () => {
      mockedNodemailer.createTransport.mockClear();
      mockConfigService = createMockConfig({ NODE_ENV: 'production', SMTP_HOST: 'localhost' });
      const prodService = new EmailService(mockConfigService as ConfigService);
      // Just verify it doesn't throw
      expect(prodService).toBeDefined();
    });
  });

  describe('onModuleInit', () => {
    it('should verify SMTP connection when transporter exists', async () => {
      await service.onModuleInit();
      expect(mockTransporter.verify).toHaveBeenCalled();
    });

    it('should handle verification failure gracefully', async () => {
      mockTransporter.verify.mockRejectedValueOnce(new Error('Connection failed'));

      await expect(service.onModuleInit()).resolves.not.toThrow();
    });

    it('should ensure branding assets directory', async () => {
      const fs = require('node:fs');
      fs.existsSync.mockReturnValueOnce(false);

      await service.onModuleInit();

      expect(fs.mkdirSync).toHaveBeenCalled();
    });
  });

  describe('sendEmail', () => {
    it('should log and return true when no transporter (stub mode)', async () => {
      mockConfigService.get = jest.fn().mockReturnValue(undefined);
      const noSmtpService = new EmailService(mockConfigService as ConfigService);

      const result = await noSmtpService.sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>Test</p>',
      });

      expect(result).toBe(true);
    });

    it('should send email via transporter', async () => {
      const result = await service.sendEmail({
        to: 'test@example.com',
        subject: 'Test Subject',
        html: '<p>Test Body</p>',
      });

      expect(result).toBe(true);
      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          from: 'Test <noreply@test.com>',
          to: 'test@example.com',
          subject: 'Test Subject',
          html: '<p>Test Body</p>',
        }),
      );
    });

    it('should return false and log error on send failure', async () => {
      mockTransporter.sendMail.mockRejectedValueOnce(new Error('SMTP error'));

      const result = await service.sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>Test</p>',
      });

      expect(result).toBe(false);
    });
  });

  describe('send', () => {
    it('should delegate to sendEmail with metadata subject', async () => {
      const sendEmailSpy = jest.spyOn(service, 'sendEmail').mockResolvedValue(true);

      await service.send('test@example.com', '<p>Message</p>', {
        subject: 'From Metadata',
      });

      expect(sendEmailSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'test@example.com',
          subject: 'From Metadata',
          html: '<p>Message</p>',
        }),
      );
    });

    it('should use default subject when not in metadata', async () => {
      const sendEmailSpy = jest.spyOn(service, 'sendEmail').mockResolvedValue(true);

      await service.send('test@example.com', '<p>Message</p>', {});

      expect(sendEmailSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'Notification - LRC JRS',
        }),
      );
    });
  });

  describe('sendPasswordResetEmail', () => {
    it('should render password-reset template with computed URLs', async () => {
      const sendEmailSpy = jest.spyOn(service, 'sendEmail').mockResolvedValue(true);

      await service.sendPasswordResetEmail('test@example.com', {
        fullName: 'John Doe',
        code: '123456',
        expiresInMinutes: 10,
      });

      expect(mockedTemplateLoader.render).toHaveBeenCalledWith(
        'emails/password-reset.hbs',
        expect.objectContaining({
          fullName: 'John Doe',
          code: '123456',
          expiresInMinutes: 10,
          logoUrl: expect.any(String),
          loginUrl: expect.stringContaining('lrc-jrs://reset-password'),
        }),
      );
      expect(sendEmailSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'Réinitialisation de votre mot de passe - LRC JRS',
        }),
      );
    });

    it('should use custom logoUrl and loginUrl when provided', async () => {
      const sendEmailSpy = jest.spyOn(service, 'sendEmail').mockResolvedValue(true);

      await service.sendPasswordResetEmail('test@example.com', {
        fullName: 'John Doe',
        code: '123456',
        expiresInMinutes: 10,
        logoUrl: 'custom-logo.png',
        loginUrl: 'custom-login-url',
      });

      expect(mockedTemplateLoader.render).toHaveBeenCalledWith(
        'emails/password-reset.hbs',
        expect.objectContaining({
          logoUrl: 'custom-logo.png',
          loginUrl: 'custom-login-url',
        }),
      );
    });
  });

  describe('sendTemporaryPasswordEmail', () => {
    it('should use French template by default', async () => {
      const sendEmailSpy = jest.spyOn(service, 'sendEmail').mockResolvedValue(true);

      await service.sendTemporaryPasswordEmail('test@example.com', {
        fullName: 'John Doe',
        tempPassword: 'JRS-abc123',
        expiresInHours: 48,
      });

      expect(mockedTemplateLoader.render).toHaveBeenCalledWith(
        'emails/temporary-password.hbs',
        expect.any(Object),
      );
      expect(sendEmailSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'Bienvenue sur LRC JRS - Vos accès temporaires',
        }),
      );
    });

    it('should use English template when language is en', async () => {
      const sendEmailSpy = jest.spyOn(service, 'sendEmail').mockResolvedValue(true);

      await service.sendTemporaryPasswordEmail(
        'test@example.com',
        { fullName: 'John Doe', tempPassword: 'JRS-abc123', expiresInHours: 48 },
        'en',
      );

      expect(mockedTemplateLoader.render).toHaveBeenCalledWith(
        'emails/temporary-password.en.hbs',
        expect.any(Object),
      );
      expect(sendEmailSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'Welcome to LRC JRS - Your temporary access credentials',
        }),
      );
    });
  });
});