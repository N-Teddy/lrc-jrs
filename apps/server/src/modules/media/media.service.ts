import 'multer';
import { ErrorCode } from '@jrs/shared';
import { Inject, Injectable } from '@nestjs/common';
import { BadRequestAppException } from '../../core/exceptions/app.exception';
import { AvatarService } from './avatar.service';
import {
  IMAGE_STORAGE,
  type ImageStorageProvider,
  type ImageUpload,
  type StoredImage,
} from './media-storage.interface';
import { validateAvatarUpload } from './upload-validation.util';

const IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
  'image/gif',
]);

@Injectable()
export class MediaService {
  constructor(
    @Inject(IMAGE_STORAGE)
    private readonly images: ImageStorageProvider,
    private readonly avatars: AvatarService,
  ) {}

  async uploadImage(input: ImageUpload): Promise<StoredImage> {
    if (!input.content?.length || !IMAGE_MIME_TYPES.has(input.mimeType)) {
      throw new BadRequestAppException(ErrorCode.FILE_TYPE_NOT_ALLOWED);
    }
    return this.images.upload(input);
  }

  async uploadAvatar(file: Express.Multer.File): Promise<string> {
    if (!file?.buffer) throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    validateAvatarUpload(file.buffer, file.mimetype);
    const stored = await this.uploadImage({
      content: file.buffer,
      filename: file.originalname,
      mimeType: file.mimetype,
      folder: 'avatars',
    });
    return stored.url;
  }

  generateAndSaveDefaultAvatar(
    seedName: string,
    identifier?: string,
    gender?: string,
  ): Promise<string> {
    return this.avatars.generateDefault(seedName, identifier, gender);
  }
}
