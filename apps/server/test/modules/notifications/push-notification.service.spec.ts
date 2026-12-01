import { PushNotificationService } from '../../../src/modules/notifications/push-notification.service';
import axios from 'axios';

jest.mock('axios');

const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('PushNotificationService', () => {
  let service: PushNotificationService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PushNotificationService();
  });

  describe('sendPushNotifications', () => {
    it('should filter valid Expo push tokens', async () => {
      const messages = [
        { to: 'ExponentPushToken[valid]', body: 'Test 1' },
        { to: 'invalid-token', body: 'Test 2' },
        { to: ['ExponentPushToken[valid2]', 'invalid2'], body: 'Test 3' },
      ];
      mockedAxios.post.mockResolvedValue({ data: { data: [{ status: 'ok' }, { status: 'ok' }] } });

      const result = await service.sendPushNotifications(messages);

      expect(mockedAxios.post).toHaveBeenCalledWith(
        'https://exp.host/--/api/v2/push/send',
        expect.arrayContaining([
          expect.objectContaining({ to: 'ExponentPushToken[valid]' }),
          expect.objectContaining({ to: ['ExponentPushToken[valid2]', 'invalid2'] }),
        ]),
        expect.any(Object),
      );
      expect(result.invalidTokens).toEqual([]);
    });

    it('should return early when no valid tokens', async () => {
      const messages = [{ to: 'invalid-token', body: 'Test' }];

      const result = await service.sendPushNotifications(messages);

      expect(result.invalidTokens).toEqual([]);
      expect(mockedAxios.post).not.toHaveBeenCalled();
    });

    it('should collect DeviceNotRegistered tokens as invalid', async () => {
      const messages = [{ to: 'ExponentPushToken[device1]', body: 'Test' }];
      mockedAxios.post.mockResolvedValue({
        data: { data: [{ status: 'error', details: { error: 'DeviceNotRegistered' } }] },
      });

      const result = await service.sendPushNotifications(messages);

      expect(result.invalidTokens).toEqual(['ExponentPushToken[device1]']);
    });

    it('should handle multiple tickets with mixed results', async () => {
      const messages = [
        { to: 'ExponentPushToken[device1]', body: 'Test 1' },
        { to: 'ExponentPushToken[device2]', body: 'Test 2' },
        { to: 'ExponentPushToken[device3]', body: 'Test 3' },
      ];
      mockedAxios.post.mockResolvedValue({
        data: {
          data: [
            { status: 'ok' },
            { status: 'error', details: { error: 'DeviceNotRegistered' } },
            { status: 'error', details: { error: 'MessageTooBig' } },
          ],
        },
      });

      const result = await service.sendPushNotifications(messages);

      expect(result.invalidTokens).toEqual(['ExponentPushToken[device2]']);
    });

    it('should handle axios errors gracefully', async () => {
      const messages = [{ to: 'ExponentPushToken[device1]', body: 'Test' }];
      mockedAxios.post.mockRejectedValue(new Error('Network error'));

      const result = await service.sendPushNotifications(messages);

      expect(result.invalidTokens).toEqual([]);
    });

    it('should include optional fields in request', async () => {
      const messages = [{
        to: 'ExponentPushToken[device1]',
        title: 'Test Title',
        body: 'Test Body',
        data: { notificationId: '123' },
        priority: 'high',
        badge: 5,
        channelId: 'default',
      }];
      mockedAxios.post.mockResolvedValue({ data: { data: [{ status: 'ok' }] } });

      await service.sendPushNotifications(messages);

      expect(mockedAxios.post).toHaveBeenCalledWith(
        'https://exp.host/--/api/v2/push/send',
        expect.arrayContaining([expect.objectContaining({
          to: 'ExponentPushToken[device1]',
          title: 'Test Title',
          body: 'Test Body',
          data: { notificationId: '123' },
          priority: 'high',
          badge: 5,
          channelId: 'default',
        })]),
        expect.any(Object),
      );
    });
  });

  describe('isExpoPushToken', () => {
    it('should validate ExponentPushToken format', () => {
      expect(service.isExpoPushToken('ExponentPushToken[abc123]')).toBe(true);
    });

    it('should validate ExpoPushToken format', () => {
      expect(service.isExpoPushToken('ExpoPushToken[xyz789]')).toBe(true);
    });

    it('should validate UUID format', () => {
      expect(service.isExpoPushToken('a1b2c3d4-e5f6-7890-abcd-ef1234567890')).toBe(true);
    });

    it('should reject invalid tokens', () => {
      expect(service.isExpoPushToken('invalid')).toBe(false);
      expect(service.isExpoPushToken('ExponentPushToken[missing-bracket')).toBe(false);
      expect(service.isExpoPushToken('')).toBe(false);
      expect(service.isExpoPushToken('not-a-token')).toBe(false);
    });
  });
});