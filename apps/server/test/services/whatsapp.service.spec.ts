import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { WhatsAppService } from '../../src/services/whatsapp.service';
import { PhoneSanitizer } from '../../src/core/utils/phone-sanitizer.util';
import { TemplateLoaderUtil } from '../../src/core/utils/template-loader.util';

jest.mock('axios');
jest.mock('../../src/core/utils/phone-sanitizer.util');
jest.mock('../../src/core/utils/template-loader.util');

const mockedAxios = axios as jest.Mocked<typeof axios>;
const mockedPhoneSanitizer = PhoneSanitizer as jest.Mocked<typeof PhoneSanitizer>;
const mockedTemplateLoader = TemplateLoaderUtil as jest.Mocked<typeof TemplateLoaderUtil>;

describe('WhatsAppService', () => {
  let service: WhatsAppService;
  let mockConfigService: Partial<ConfigService>;

  beforeEach(() => {
    jest.clearAllMocks();

    mockConfigService = {
      getOrThrow: jest.fn().mockImplementation((key: string) => {
        if (key === 'WHATSAPP_API_BASE_URL') return 'https://dash.jifihub.com/api';
        if (key === 'WHATSAPP_API_KEY') return 'Bearer mock_key';
        return '';
      }),
      get: jest.fn().mockImplementation((key: string) => {
        if (key === 'NODE_ENV') return 'development';
        return undefined;
      }),
    };

    mockedPhoneSanitizer.toInternationalDigits.mockImplementation((input: string) => {
      if (!input) return '';
      let digits = input.replace(/\D/g, '');
      if (digits.startsWith('00')) digits = digits.slice(2);
      if (digits.length === 9 && (digits.startsWith('6') || digits.startsWith('2'))) {
        digits = `237${digits}`;
      }
      return digits;
    });
    mockedPhoneSanitizer.maskPhoneNumber.mockImplementation((phone: string) => {
      const sanitized = mockedPhoneSanitizer.toInternationalDigits(phone);
      if (sanitized.length <= 6) return sanitized;
      return `${sanitized.slice(0, 3)}••••••${sanitized.slice(-3)}`;
    });

    mockedTemplateLoader.render.mockImplementation((template: string, data: any) => {
      return `Rendered: ${template} with ${JSON.stringify(data)}`;
    });

    service = new WhatsAppService(mockConfigService as ConfigService);
  });

  describe('checkContact', () => {
    it('should return false for empty/invalid phone', async () => {
      mockedPhoneSanitizer.toInternationalDigits.mockReturnValueOnce('');

      const result = await service.checkContact('');

      expect(result).toBe(false);
      expect(mockedAxios.get).not.toHaveBeenCalled();
    });

    it('should return true when JiFi API returns exists: true', async () => {
      mockedPhoneSanitizer.toInternationalDigits.mockReturnValueOnce('237693087159');
      mockedAxios.get.mockResolvedValueOnce({
        data: { data: { exists: true } },
      });

      const result = await service.checkContact('+237 693 08 71 59');

      expect(result).toBe(true);
      expect(mockedAxios.get).toHaveBeenCalledWith(
        'https://dash.jifihub.com/api/contacts/237693087159',
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer mock_key',
          }),
        }),
      );
    });

    it('should return false when JiFi API returns exists: false', async () => {
      mockedPhoneSanitizer.toInternationalDigits.mockReturnValueOnce('237693087159');
      mockedAxios.get.mockResolvedValueOnce({
        data: { data: { exists: false } },
      });

      const result = await service.checkContact('693087159');

      expect(result).toBe(false);
    });

    it('should return false on API error', async () => {
      mockedPhoneSanitizer.toInternationalDigits.mockReturnValueOnce('237693087159');
      mockedAxios.get.mockRejectedValueOnce(new Error('Network error'));

      const result = await service.checkContact('+237 693 08 71 59');

      expect(result).toBe(false);
    });

    it('should sanitize phone number before API call', async () => {
      mockedPhoneSanitizer.toInternationalDigits.mockReturnValueOnce('237693087159');
      mockedAxios.get.mockResolvedValueOnce({ data: { data: { exists: true } } });

      await service.checkContact('+237 693 08 71 59');

      expect(mockedPhoneSanitizer.toInternationalDigits).toHaveBeenCalledWith('+237 693 08 71 59');
    });
  });

  describe('sendTextMessage', () => {
    it('should suppress and log in development mode', async () => {
      mockConfigService.get = jest.fn().mockImplementation((key: string) => {
        if (key === 'NODE_ENV') return 'development';
        return undefined;
      });
      service = new WhatsAppService(mockConfigService as ConfigService);

      mockedPhoneSanitizer.toInternationalDigits.mockReturnValueOnce('237693087159');

      const result = await service.sendTextMessage('+237 693 08 71 59', 'Test message');

      expect(result).toBe(true);
      expect(mockedAxios.post).not.toHaveBeenCalled();
    });

    it('should dispatch via axios in production mode', async () => {
      mockConfigService.get = jest.fn().mockImplementation((key: string) => {
        if (key === 'NODE_ENV') return 'production';
        return undefined;
      });
      service = new WhatsAppService(mockConfigService as ConfigService);

      mockedPhoneSanitizer.toInternationalDigits.mockReturnValueOnce('237693087159');
      mockedAxios.post.mockResolvedValueOnce({
        data: { success: true, messageId: 'msg-123' },
      });

      const result = await service.sendTextMessage('+237 693 08 71 59', 'Test message');

      expect(result).toBe(true);
      expect(mockedAxios.post).toHaveBeenCalledWith(
        'https://dash.jifihub.com/api/messages/text',
        expect.objectContaining({
          to: '237693087159',
          text: 'Test message',
        }),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer mock_key',
            'Content-Type': 'application/json',
          }),
        }),
      );
    });

    it('should return false when API returns success: false', async () => {
      mockConfigService.get = jest.fn().mockImplementation((key: string) => {
        if (key === 'NODE_ENV') return 'production';
        return undefined;
      });
      service = new WhatsAppService(mockConfigService as ConfigService);

      mockedPhoneSanitizer.toInternationalDigits.mockReturnValueOnce('237693087159');
      mockedAxios.post.mockResolvedValueOnce({
        data: { success: false, error: 'Invalid number' },
      });

      const result = await service.sendTextMessage('+237 693 08 71 59', 'Test message');

      expect(result).toBe(false);
    });

    it('should return false on API error', async () => {
      mockConfigService.get = jest.fn().mockImplementation((key: string) => {
        if (key === 'NODE_ENV') return 'production';
        return undefined;
      });
      service = new WhatsAppService(mockConfigService as ConfigService);

      mockedPhoneSanitizer.toInternationalDigits.mockReturnValueOnce('237693087159');
      mockedAxios.post.mockRejectedValueOnce(new Error('Network error'));

      const result = await service.sendTextMessage('+237 693 08 71 59', 'Test message');

      expect(result).toBe(false);
    });

    it('should handle Cloudflare bot protection in error', async () => {
      mockConfigService.get = jest.fn().mockImplementation((key: string) => {
        if (key === 'NODE_ENV') return 'production';
        return undefined;
      });
      service = new WhatsAppService(mockConfigService as ConfigService);

      mockedPhoneSanitizer.toInternationalDigits.mockReturnValueOnce('237693087159');
      mockedAxios.post.mockRejectedValueOnce({
        message: 'Error',
        response: { data: '<html>Cloudflare</html>', status: 403 },
      });

      const result = await service.sendTextMessage('+237 693 08 71 59', 'Test message');

      expect(result).toBe(false);
    });

    it('should return false for empty destination number', async () => {
      mockedPhoneSanitizer.toInternationalDigits.mockReturnValueOnce('');

      const result = await service.sendTextMessage('', 'Test message');

      expect(result).toBe(false);
      expect(mockedAxios.post).not.toHaveBeenCalled();
    });
  });

  describe('sendPasswordResetMessage', () => {
    it('should render password-reset template and delegate to sendTextMessage', async () => {
      const sendTextMessageSpy = jest.spyOn(service, 'sendTextMessage').mockResolvedValue(true);

      await service.sendPasswordResetMessage('+237 693 08 71 59', {
        fullName: 'John Doe',
        code: '123456',
        expiresInMinutes: 10,
      });

      expect(mockedTemplateLoader.render).toHaveBeenCalledWith(
        'whatsapp/password-reset.txt',
        { fullName: 'John Doe', code: '123456', expiresInMinutes: 10 },
      );
      expect(sendTextMessageSpy).toHaveBeenCalledWith(
        '+237 693 08 71 59',
        expect.stringContaining('Rendered: whatsapp/password-reset.txt'),
      );
    });
  });

  describe('sendTemporaryPasswordMessage', () => {
    it('should use French template by default', async () => {
      const sendTextMessageSpy = jest.spyOn(service, 'sendTextMessage').mockResolvedValue(true);

      await service.sendTemporaryPasswordMessage('+237 693 08 71 59', {
        fullName: 'John Doe',
        tempPassword: 'JRS-abc123',
        expiresInHours: 48,
      });

      expect(mockedTemplateLoader.render).toHaveBeenCalledWith(
        'whatsapp/temporary-password.fr.txt',
        expect.any(Object),
      );
    });

    it('should use English template when language is en', async () => {
      const sendTextMessageSpy = jest.spyOn(service, 'sendTextMessage').mockResolvedValue(true);

      await service.sendTemporaryPasswordMessage(
        '+237 693 08 71 59',
        { fullName: 'John Doe', tempPassword: 'JRS-abc123', expiresInHours: 48 },
        'en',
      );

      expect(mockedTemplateLoader.render).toHaveBeenCalledWith(
        'whatsapp/temporary-password.en.txt',
        expect.any(Object),
      );
    });
  });
});