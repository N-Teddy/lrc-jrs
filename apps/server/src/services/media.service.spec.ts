import * as fs from 'node:fs';
import type { AppConfigService } from '../core/config/config.service';
import { MediaService } from './media.service';

describe('MediaService', () => {
  let service: MediaService;

  beforeEach(async () => {
    const mockConfigService: Partial<AppConfigService> = {
      app: { nodeEnv: 'development', port: 3000, apiPrefix: 'api' },
      media: {
        storageDriver: 'local',
        uploadDir: './uploads',
        appUrl: 'http://localhost:3000',
        avatarStyle: 'avataaars',
        cloudinary: {
          cloudName: null,
          apiKey: null,
          apiSecret: null,
          folder: null,
        },
      },
    } as unknown as Partial<AppConfigService>;

    service = new MediaService(mockConfigService as AppConfigService);
    await service.onModuleInit();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should generate an SVG avatar and return accessible URL', async () => {
    const url = await service.generateAndSaveDefaultAvatar(
      'Emmanuel Petit',
      'test-phone',
    );
    expect(url).toContain('http://localhost:3000/uploads/avatars/');
    expect(url.endsWith('.svg')).toBe(true);

    // Extract filename and check that file was written to disk
    const filename = url.split('/').pop() || '';
    const localFilePath = `./uploads/avatars/${filename}`;
    expect(fs.existsSync(localFilePath)).toBe(true);

    const content = fs.readFileSync(localFilePath, 'utf-8');
    expect(content).toContain('<svg');

    // Clean up test file
    fs.unlinkSync(localFilePath);
  });

  it('should upload an in-memory buffer as an avatar', async () => {
    const mockFile: Express.Multer.File = {
      fieldname: 'avatar',
      originalname: 'test-profile.png',
      encoding: '7bit',
      mimetype: 'image/png',
      size: 4,
      buffer: Buffer.from([137, 80, 78, 71]), // PNG magic header
      stream: null as any,
      destination: '',
      filename: '',
      path: '',
    };

    const url = await service.uploadAvatar(mockFile);
    expect(url).toContain('http://localhost:3000/uploads/avatars/');
    expect(url.endsWith('.png')).toBe(true);

    const filename = url.split('/').pop() || '';
    const localFilePath = `./uploads/avatars/${filename}`;
    expect(fs.existsSync(localFilePath)).toBe(true);

    // Clean up
    fs.unlinkSync(localFilePath);
  });
});
