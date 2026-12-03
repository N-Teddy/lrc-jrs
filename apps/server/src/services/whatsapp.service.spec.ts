import axios from 'axios';
import { AppConfigService } from '../core/config/config.service';
import { WhatsAppService } from './whatsapp.service';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('WhatsAppService - Production Guard', () => {
  let service: WhatsAppService;
  let mockConfigService: Partial<AppConfigService>;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should suppress and log WhatsApp messages in development mode (NODE_ENV !== production)', async () => {
    mockConfigService = {
      whatsapp: {
        apiBaseUrl: 'https://dash.jifihub.com/api',
        apiKey: 'Bearer mock_key',
      },
      app: { nodeEnv: 'development', port: 3000, apiPrefix: 'api' },
    } as unknown as AppConfigService;

    service = new WhatsAppService(mockConfigService as AppConfigService);

    const result = await service.sendTextMessage(
      '+237670000000',
      'Test message in dev',
    );

    expect(result).toBe(true);
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('should dispatch WhatsApp messages via axios when in production mode (NODE_ENV === production)', async () => {
    mockConfigService = {
      whatsapp: {
        apiBaseUrl: 'https://dash.jifihub.com/api',
        apiKey: 'Bearer mock_key',
      },
      app: { nodeEnv: 'production', port: 3000, apiPrefix: 'api' },
    } as unknown as AppConfigService;

    mockedAxios.post.mockResolvedValueOnce({
      data: { success: true, messageId: 'msg-123' },
    });

    service = new WhatsAppService(mockConfigService as AppConfigService);

    const result = await service.sendTextMessage(
      '+237670000000',
      'Test message in prod',
    );

    expect(result).toBe(true);
    expect(mockedAxios.post).toHaveBeenCalledTimes(1);
    expect(mockedAxios.post).toHaveBeenCalledWith(
      'https://dash.jifihub.com/api/messages/text',
      expect.objectContaining({
        to: '237670000000',
        text: 'Test message in prod',
      }),
      expect.any(Object),
    );
  });
});
