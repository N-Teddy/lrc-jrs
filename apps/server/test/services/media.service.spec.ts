import { MediaService } from '../../src/services/media.service';
import { ConfigService } from '@nestjs/config';
import { BadRequestAppException } from '../../src/core/exceptions/app.exception';
import { ErrorCode } from '@jrs/shared';

jest.mock('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    uploader: {
      upload_stream: jest.fn(),
    },
  },
}));

jest.mock('@dicebear/core', () => ({
  createAvatar: jest.fn(),
}));

jest.mock('node:fs', () => ({
  promises: {
    mkdir: jest.fn().mockResolvedValue(undefined),
    writeFile: jest.fn().mockResolvedValue(undefined),
  },
  existsSync: jest.fn().mockReturnValue(true),
  mkdirSync: jest.fn(),
  copyFileSync: jest.fn(),
}));

import * as fs from 'node:fs';
import * as cloudinary from 'cloudinary';
import { createAvatar } from '@dicebear/core';

const mockedFs = fs as jest.Mocked<typeof fs>;
const mockedCloudinary = cloudinary.v2 as jest.Mocked<typeof cloudinary.v2>;
const mockedCreateAvatar = createAvatar as jest.MockedFunction<typeof createAvatar>;

describe('MediaService', () => {
  let service: MediaService;
  let mockConfigService: Partial<ConfigService>;

  const createMockAvatar = (overrides = {}) => ({
    toString: jest.fn().mockReturnValue('<svg>test</svg>'),
    toDataUri: jest.fn().mockReturnValue('data:image/svg+xml;base64,PHN2Zz4='),
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();

    mockConfigService = {
      get: jest.fn().mockImplementation((key: string, defaultValue?: any) => {
        if (key === 'NODE_ENV') return 'development';
        if (key === 'MEDIA_STORAGE_DRIVER') return 'local';
        if (key === 'PORT') return 3000;
        if (key === 'APP_URL') return 'http://localhost:3000';
        if (key === 'UPLOAD_DIR') return './uploads';
        if (key === 'MEDIA_AVATAR_STYLE') return 'avataaars';
        if (key === 'CLOUDINARY_CLOUD_NAME') return undefined;
        if (key === 'CLOUDINARY_API_KEY') return undefined;
        if (key === 'CLOUDINARY_API_SECRET') return undefined;
        if (key === 'CLOUDINARY_FOLDER') return 'lrc-jrs/avatars';
        return defaultValue;
      }),
    };

    mockedCreateAvatar.mockReturnValue(createMockAvatar());
    mockedCloudinary.config.mockImplementation(() => {});

    service = new MediaService(mockConfigService as ConfigService);
  });

  describe('constructor', () => {
    it('should set local driver in development', () => {
      expect(service).toBeDefined();
    });

    it('should configure Cloudinary when credentials present', () => {
      mockConfigService.get = jest.fn().mockImplementation((key: string) => {
        if (key === 'NODE_ENV') return 'production';
        if (key === 'CLOUDINARY_CLOUD_NAME') return 'test-cloud';
        if (key === 'CLOUDINARY_API_KEY') return 'test-key';
        if (key === 'CLOUDINARY_API_SECRET') return 'test-secret';
        return undefined;
      });

      const prodService = new MediaService(mockConfigService as ConfigService);
      expect(mockedCloudinary.config).toHaveBeenCalledWith(
        expect.objectContaining({
          cloud_name: 'test-cloud',
          api_key: 'test-key',
          api_secret: 'test-secret',
          secure: true,
        }),
      );
    });
  });

  describe('uploadAvatar', () => {
    const mockFile = {
      fieldname: 'avatar',
      originalname: 'test-profile.png',
      encoding: '7bit',
      mimetype: 'image/png',
      size: 4,
      buffer: Buffer.from([137, 80, 78, 71]),
      stream: null,
      destination: '',
      filename: '',
      path: '',
    } as Express.Multer.File;

    it('should throw BadRequestAppException for missing buffer', async () => {
      const invalidFile = { ...mockFile, buffer: undefined };

      await expect(service.uploadAvatar(invalidFile as any)).rejects.toThrow(
        BadRequestAppException,
      );
    });

    it('should throw BadRequestAppException for invalid mime type', async () => {
      const invalidFile = { ...mockFile, mimetype: 'application/pdf' };

      await expect(service.uploadAvatar(invalidFile as any)).rejects.toThrow(
        BadRequestAppException,
      );
    });

    it('should upload to local storage in development', async () => {
      mockedFs.promises.writeFile.mockResolvedValueOnce(undefined);

      const url = await service.uploadAvatar(mockFile);

      expect(url).toContain('http://localhost:3000/uploads/avatars/');
      expect(url).toMatch(/\.png$/);
      expect(mockedFs.promises.mkdir).toHaveBeenCalled();
      expect(mockedFs.promises.writeFile).toHaveBeenCalled();
    });

    it('should use Cloudinary in production with credentials', async () => {
      mockConfigService.get = jest.fn().mockImplementation((key: string) => {
        if (key === 'NODE_ENV') return 'production';
        if (key === 'MEDIA_STORAGE_DRIVER') return 'cloudinary';
        if (key === 'CLOUDINARY_CLOUD_NAME') return 'test-cloud';
        if (key === 'CLOUDINARY_API_KEY') return 'test-key';
        if (key === 'CLOUDINARY_API_SECRET') return 'test-secret';
        if (key === 'CLOUDINARY_FOLDER') return 'lrc-jrs/avatars';
        return undefined;
      });

      const uploadStreamCallback = (options: any, callback: any) => {
        callback(null, { secure_url: 'https://cloudinary.com/avatar.png' });
        return { end: jest.fn() };
      };
      mockedCloudinary.uploader.upload_stream.mockImplementation(uploadStreamCallback);

      const prodService = new MediaService(mockConfigService as ConfigService);
      const url = await prodService.uploadAvatar(mockFile);

      expect(url).toBe('https://cloudinary.com/avatar.png');
      expect(mockedCloudinary.uploader.upload_stream).toHaveBeenCalled();
    });

    it('should fall back to local on Cloudinary failure in development', async () => {
      mockConfigService.get = jest.fn().mockImplementation((key: string) => {
        if (key === 'NODE_ENV') return 'development';
        if (key === 'MEDIA_STORAGE_DRIVER') return 'cloudinary';
        if (key === 'CLOUDINARY_CLOUD_NAME') return 'test-cloud';
        if (key === 'CLOUDINARY_API_KEY') return 'test-key';
        if (key === 'CLOUDINARY_API_SECRET') return 'test-secret';
        if (key === 'PORT') return 3000;
        if (key === 'APP_URL') return 'http://localhost:3000';
        return undefined;
      });

      const uploadStreamCallback = (options: any, callback: any) => {
        callback(new Error('Upload failed'), null);
        return { end: jest.fn() };
      };
      mockedCloudinary.uploader.upload_stream.mockImplementation(uploadStreamCallback);
      mockedFs.promises.writeFile.mockResolvedValueOnce(undefined);

      const devService = new MediaService(mockConfigService as ConfigService);
      const url = await devService.uploadAvatar(mockFile);

      expect(url).toContain('http://localhost:3000/uploads/avatars/');
    });

    it('should throw on Cloudinary failure in production', async () => {
      mockConfigService.get = jest.fn().mockImplementation((key: string) => {
        if (key === 'NODE_ENV') return 'production';
        if (key === 'MEDIA_STORAGE_DRIVER') return 'cloudinary';
        if (key === 'CLOUDINARY_CLOUD_NAME') return 'test-cloud';
        if (key === 'CLOUDINARY_API_KEY') return 'test-key';
        if (key === 'CLOUDINARY_API_SECRET') return 'test-secret';
        return undefined;
      });

      const uploadStreamCallback = (options: any, callback: any) => {
        callback(new Error('Upload failed'), null);
        return { end: jest.fn() };
      };
      mockedCloudinary.uploader.upload_stream.mockImplementation(uploadStreamCallback);

      const prodService = new MediaService(mockConfigService as ConfigService);

      await expect(prodService.uploadAvatar(mockFile)).rejects.toThrow(
        BadRequestAppException,
      );
    });
  });

  describe('generateAndSaveDefaultAvatar', () => {
    it('should generate avatar with correct style and options', async () => {
      mockedFs.promises.writeFile.mockResolvedValueOnce(undefined);

      const url = await service.generateAndSaveDefaultAvatar('John Doe', 'phone123', 'MALE');

      expect(mockedCreateAvatar).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          seed: 'John Doe',
          backgroundColor: expect.any(Array),
        }),
      );
      expect(url).toContain('http://localhost:3000/uploads/avatars/');
      expect(url).toMatch(/\.svg$/);
    });

    it('should apply male-specific options for avataaars style', async () => {
      mockedFs.promises.writeFile.mockResolvedValueOnce(undefined);

      await service.generateAndSaveDefaultAvatar('John Doe', 'phone123', 'MALE');

      const options = mockedCreateAvatar.mock.calls[0][1];
      expect(options.top).toBeDefined();
      expect(options.facialHair).toBeDefined();
      expect(options.facialHairProbability).toBe(35);
    });

    it('should apply female-specific options for avataaars style', async () => {
      mockedFs.promises.writeFile.mockResolvedValueOnce(undefined);

      await service.generateAndSaveDefaultAvatar('Jane Doe', 'phone123', 'FEMALE');

      const options = mockedCreateAvatar.mock.calls[0][1];
      expect(options.top).toBeDefined();
      expect(options.facialHairProbability).toBe(0);
    });

    it('should use lorelei style options', async () => {
      mockConfigService.get = jest.fn().mockImplementation((key: string, defaultValue?: any) => {
        if (key === 'MEDIA_AVATAR_STYLE') return 'lorelei';
        return defaultValue;
      });
      service = new MediaService(mockConfigService as ConfigService);
      mockedFs.promises.writeFile.mockResolvedValueOnce(undefined);

      await service.generateAndSaveDefaultAvatar('John Doe', 'phone123', 'MALE');

      const options = mockedCreateAvatar.mock.calls[0][1];
      expect(options.beardProbability).toBe(35);
      expect(options.hairAccessoriesProbability).toBe(0);
    });

    it('should upload to Cloudinary when configured', async () => {
      mockConfigService.get = jest.fn().mockImplementation((key: string) => {
        if (key === 'NODE_ENV') return 'production';
        if (key === 'MEDIA_STORAGE_DRIVER') return 'cloudinary';
        if (key === 'CLOUDINARY_CLOUD_NAME') return 'test-cloud';
        if (key === 'CLOUDINARY_API_KEY') return 'test-key';
        if (key === 'CLOUDINARY_API_SECRET') return 'test-secret';
        if (key === 'CLOUDINARY_FOLDER') return 'lrc-jrs/avatars';
        if (key === 'MEDIA_AVATAR_STYLE') return 'avataaars';
        return undefined;
      });

      const uploadStreamCallback = (options: any, callback: any) => {
        callback(null, { secure_url: 'https://cloudinary.com/avatar.png' });
        return { end: jest.fn() };
      };
      mockedCloudinary.uploader.upload_stream.mockImplementation(uploadStreamCallback);

      const prodService = new MediaService(mockConfigService as ConfigService);
      const url = await prodService.generateAndSaveDefaultAvatar('John Doe', 'phone123');

      expect(url).toBe('https://cloudinary.com/avatar.png');
      expect(mockedCloudinary.uploader.upload_stream).toHaveBeenCalledWith(
        expect.objectContaining({
          folder: 'lrc-jrs/avatars',
          format: 'png',
        }),
        expect.any(Function),
      );
    });

    it('should return data URI on Cloudinary failure in production', async () => {
      mockConfigService.get = jest.fn().mockImplementation((key: string) => {
        if (key === 'NODE_ENV') return 'production';
        if (key === 'MEDIA_STORAGE_DRIVER') return 'cloudinary';
        if (key === 'CLOUDINARY_CLOUD_NAME') return 'test-cloud';
        if (key === 'CLOUDINARY_API_KEY') return 'test-key';
        if (key === 'CLOUDINARY_API_SECRET') return 'test-secret';
        if (key === 'CLOUDINARY_FOLDER') return 'lrc-jrs/avatars';
        if (key === 'MEDIA_AVATAR_STYLE') return 'avataaars';
        return undefined;
      });

      const uploadStreamCallback = (options: any, callback: any) => {
        callback(new Error('Upload failed'), null);
        return { end: jest.fn() };
      };
      mockedCloudinary.uploader.upload_stream.mockImplementation(uploadStreamCallback);

      const prodService = new MediaService(mockConfigService as ConfigService);
      const url = await prodService.generateAndSaveDefaultAvatar('John Doe', 'phone123');

      expect(url).toBe('data:image/svg+xml;base64,PHN2Zz4=');
    });
  });

  describe('shouldUseCloudinary', () => {
    it('should return true when driver is cloudinary and creds present', () => {
      mockConfigService.get = jest.fn().mockImplementation((key: string) => {
        if (key === 'MEDIA_STORAGE_DRIVER') return 'cloudinary';
        if (key === 'CLOUDINARY_CLOUD_NAME') return 'test';
        if (key === 'CLOUDINARY_API_KEY') return 'test';
        if (key === 'CLOUDINARY_API_SECRET') return 'test';
        return undefined;
      });
      service = new MediaService(mockConfigService as ConfigService);

      expect((service as any).shouldUseCloudinary()).toBe(true);
    });

    it('should return false when driver is local', () => {
      mockConfigService.get = jest.fn().mockImplementation((key: string) => {
        if (key === 'MEDIA_STORAGE_DRIVER') return 'local';
        return undefined;
      });
      service = new MediaService(mockConfigService as ConfigService);

      expect((service as any).shouldUseCloudinary()).toBe(false);
    });

    it('should return false when Cloudinary creds missing', () => {
      mockConfigService.get = jest.fn().mockImplementation((key: string) => {
        if (key === 'MEDIA_STORAGE_DRIVER') return 'cloudinary';
        if (key === 'CLOUDINARY_CLOUD_NAME') return undefined;
        return undefined;
      });
      service = new MediaService(mockConfigService as ConfigService);

      expect((service as any).shouldUseCloudinary()).toBe(false);
    });
  });

  describe('resolveExtension', () => {
    it('should extract extension from filename', () => {
      const service = new MediaService(mockConfigService as ConfigService);
      expect((service as any).resolveExtension('test.jpg', 'image/png')).toBe('.jpg');
      expect((service as any).resolveExtension('test.png', 'image/jpeg')).toBe('.png');
    });

    it('should fallback to mime type when no valid extension', () => {
      const service = new MediaService(mockConfigService as ConfigService);
      expect((service as any).resolveExtension('test', 'image/jpeg')).toBe('.jpg');
      expect((service as any).resolveExtension('test', 'image/png')).toBe('.png');
      expect((service as any).resolveExtension('test', 'image/webp')).toBe('.webp');
      expect((service as any).resolveExtension('test', 'image/svg+xml')).toBe('.svg');
      expect((service as any).resolveExtension('test', 'image/gif')).toBe('.gif');
      expect((service as any).resolveExtension('test', 'unknown')).toBe('.png');
    });

    it('should ignore extensions longer than 5 chars', () => {
      const service = new MediaService(mockConfigService as ConfigService);
      expect((service as any).resolveExtension('test.very-long', 'image/png')).toBe('.png');
    });
  });
});