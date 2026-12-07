import * as fs from 'node:fs';
import * as path from 'node:path';
import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../../../core/config/config.service';
import type {
  ImageStorageProvider,
  ImageUpload,
  StoredImage,
} from '../../media-storage.interface';

@Injectable()
export class LocalImageStorage implements ImageStorageProvider {
  private readonly uploadDir: string;
  private readonly baseUrl: string;

  constructor(config: AppConfigService) {
    this.uploadDir = config.media.uploadDir
      ? path.resolve(config.media.uploadDir)
      : path.join(process.cwd(), 'uploads');
    this.baseUrl = (
      config.media.appUrl ?? `http://localhost:${config.app.port}`
    ).replace(/\/$/, '');
  }

  async upload(input: ImageUpload): Promise<StoredImage> {
    const folder = input.folder ?? 'images';
    const extension = this.extension(input.filename, input.mimeType);
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}${extension}`;
    const relativeKey = `${folder}/${filename}`;
    const targetFolder = path.join(this.uploadDir, folder);
    await fs.promises.mkdir(targetFolder, { recursive: true });
    await fs.promises.writeFile(
      path.join(targetFolder, filename),
      input.content,
    );
    return { key: relativeKey, url: `${this.baseUrl}/uploads/${relativeKey}` };
  }

  async delete(key: string): Promise<void> {
    const target = path.resolve(this.uploadDir, key);
    const root = `${path.resolve(this.uploadDir)}${path.sep}`;
    if (!target.startsWith(root)) throw new Error('Invalid local media key');
    await fs.promises.unlink(target).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error;
    });
  }

  private extension(filename: string, mimeType: string): string {
    const ext = path.extname(filename);
    if (ext && ext.length <= 5) return ext.toLowerCase();
    return (
      {
        'image/jpeg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
        'image/svg+xml': '.svg',
        'image/gif': '.gif',
      }[mimeType] ?? '.png'
    );
  }
}
