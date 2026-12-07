import { Injectable } from '@nestjs/common';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { AppConfigService } from '../../../../core/config/config.service';
import type {
  ImageStorageProvider,
  ImageUpload,
  StoredImage,
} from '../../media-storage.interface';

@Injectable()
export class CloudinaryImageStorage implements ImageStorageProvider {
  private readonly defaultFolder: string;

  constructor(config: AppConfigService) {
    const settings = config.media.cloudinary;
    cloudinary.config({
      cloud_name: settings.cloudName!,
      api_key: settings.apiKey!,
      api_secret: settings.apiSecret!,
      secure: true,
    });
    this.defaultFolder = settings.folder ?? 'lrc-jrs';
  }

  upload(input: ImageUpload): Promise<StoredImage> {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: input.folder
            ? `${this.defaultFolder}/${input.folder}`
            : this.defaultFolder,
          resource_type: 'image',
          ...(input.mimeType === 'image/svg+xml' ? { format: 'png' } : {}),
        },
        (error, result: UploadApiResponse | undefined) => {
          if (error || !result)
            return reject(error ?? new Error('Upload failed'));
          resolve({ url: result.secure_url, key: result.public_id });
        },
      );
      stream.end(input.content);
    });
  }

  async delete(key: string): Promise<void> {
    await cloudinary.uploader.destroy(key, { resource_type: 'image' });
  }
}
