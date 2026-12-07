import { ErrorCode } from '@jrs/shared';
import { BadRequestAppException } from '../../src/core/exceptions/app.exception';
import type { AvatarService } from '../../src/modules/media/avatar.service';
import { MediaService } from '../../src/modules/media/media.service';
import type { ImageStorageProvider } from '../../src/modules/media/media-storage.interface';

describe('MediaService', () => {
  const images: jest.Mocked<ImageStorageProvider> = {
    upload: jest.fn(),
    delete: jest.fn(),
  };
  const avatars = {
    generateDefault: jest.fn(),
  } as unknown as jest.Mocked<AvatarService>;
  let service: MediaService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new MediaService(images, avatars);
  });

  it('validates and delegates an avatar upload', async () => {
    images.upload.mockResolvedValue({
      key: 'avatars/a',
      url: 'https://image/a',
    });
    const file = {
      buffer: Buffer.from('image'),
      originalname: 'avatar.png',
      mimetype: 'image/png',
    } as Express.Multer.File;

    await expect(service.uploadAvatar(file)).resolves.toBe('https://image/a');
    expect(images.upload).toHaveBeenCalledWith({
      content: file.buffer,
      filename: 'avatar.png',
      mimeType: 'image/png',
      folder: 'avatars',
    });
  });

  it('rejects unsupported image types without calling storage', async () => {
    await expect(
      service.uploadImage({
        content: Buffer.from('pdf'),
        filename: 'file.pdf',
        mimeType: 'application/pdf',
      }),
    ).rejects.toMatchObject<Partial<BadRequestAppException>>({
      errorCode: ErrorCode.BAD_REQUEST,
    });
    expect(images.upload).not.toHaveBeenCalled();
  });

  it('delegates default avatar generation to AvatarService', async () => {
    avatars.generateDefault.mockResolvedValue('https://image/default');
    await expect(
      service.generateAndSaveDefaultAvatar('Jane', '123', 'FEMALE'),
    ).resolves.toBe('https://image/default');
    expect(avatars.generateDefault).toHaveBeenCalledWith(
      'Jane',
      '123',
      'FEMALE',
    );
  });
});
