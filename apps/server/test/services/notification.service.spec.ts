import { NotificationService } from '../../src/services/notification.service';
import { EmailService } from '../../src/services/email.service';
import { WhatsAppService } from '../../src/services/whatsapp.service';

describe('NotificationService', () => {
  let service: NotificationService;
  let mockEmailService: Partial<EmailService>;
  let mockWhatsAppService: Partial<WhatsAppService>;

  beforeEach(() => {
    jest.clearAllMocks();

    mockEmailService = {
      channel: 'email',
      send: jest.fn().mockResolvedValue(true),
    };

    mockWhatsAppService = {
      channel: 'whatsapp',
      send: jest.fn().mockResolvedValue(true),
    };

    service = new NotificationService(
      mockEmailService as EmailService,
      mockWhatsAppService as WhatsAppService,
    );
  });

  describe('sendNotification', () => {
    it('should route to WhatsApp when preferred channel is whatsapp', async () => {
      mockWhatsAppService.send.mockResolvedValueOnce(true);

      const result = await service.sendNotification(
        'whatsapp',
        '237693087159',
        'Test message',
        { metadata: 'test' },
      );

      expect(result).toBe(true);
      expect(mockWhatsAppService.send).toHaveBeenCalledWith(
        '237693087159',
        'Test message',
        { metadata: 'test' },
      );
      expect(mockEmailService.send).not.toHaveBeenCalled();
    });

    it('should route to Email when preferred channel is email', async () => {
      mockEmailService.send.mockResolvedValueOnce(true);

      const result = await service.sendNotification(
        'email',
        'test@example.com',
        'Test message',
        { metadata: 'test' },
      );

      expect(result).toBe(true);
      expect(mockEmailService.send).toHaveBeenCalledWith(
        'test@example.com',
        'Test message',
        { metadata: 'test' },
      );
      expect(mockWhatsAppService.send).not.toHaveBeenCalled();
    });

    it('should fall back to email when WhatsApp fails', async () => {
      mockWhatsAppService.send.mockResolvedValueOnce(false);
      mockEmailService.send.mockResolvedValueOnce(true);

      const result = await service.sendNotification(
        'whatsapp',
        '237693087159',
        'Test message',
      );

      expect(result).toBe(true);
      expect(mockWhatsAppService.send).toHaveBeenCalled();
      expect(mockEmailService.send).toHaveBeenCalled();
    });

    it('should return false when both channels fail', async () => {
      mockWhatsAppService.send.mockResolvedValueOnce(false);
      mockEmailService.send.mockResolvedValueOnce(false);

      const result = await service.sendNotification(
        'whatsapp',
        '237693087159',
        'Test message',
      );

      expect(result).toBe(false);
    });

    it('should fall back to email when channel is unknown', async () => {
      mockEmailService.send.mockResolvedValueOnce(true);

      const result = await service.sendNotification(
        'unknown' as any,
        'test@example.com',
        'Test message',
      );

      expect(result).toBe(true);
      expect(mockEmailService.send).toHaveBeenCalled();
    });

    it('should return false when no strategies available', async () => {
      service = new NotificationService();

      const result = await service.sendNotification(
        'email',
        'test@example.com',
        'Test message',
      );

      expect(result).toBe(false);
    });
  });
});