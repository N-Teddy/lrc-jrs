import { createAvatar } from '@dicebear/core';
import type { AppConfigService } from '../../src/core/config/config.service';
import { AvatarService } from '../../src/modules/media/avatar.service';
import type { ImageStorageProvider } from '../../src/modules/media/media-storage.interface';

jest.mock('@dicebear/core', () => ({ createAvatar: jest.fn() }));

describe('AvatarService', () => {
  it('generates DiceBear content and delegates its storage', async () => {
    const config = {
      media: { avatarStyle: 'avataaars' },
    } as AppConfigService;
    const images: jest.Mocked<ImageStorageProvider> = {
      upload: jest.fn().mockResolvedValue({
        key: 'avatars/jane',
        url: 'https://image/jane',
      }),
      delete: jest.fn(),
    };
    (createAvatar as jest.Mock).mockReturnValue({
      toString: () => '<svg>avatar</svg>',
    });
    const service = new AvatarService(config, images);

    await expect(
      service.generateDefault('Jane Doe', '123', 'FEMALE'),
    ).resolves.toBe('https://image/jane');
    expect(createAvatar).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ facialHairProbability: 0 }),
    );
    expect(images.upload).toHaveBeenCalledWith(
      expect.objectContaining({
        filename: '123.svg',
        mimeType: 'image/svg+xml',
        folder: 'avatars',
      }),
    );
  });
});
