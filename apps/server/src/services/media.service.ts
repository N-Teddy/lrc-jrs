import * as fs from 'node:fs';
import * as path from 'node:path';
import 'multer';
import {
  adventurer,
  avataaars,
  bottts,
  funEmoji,
  lorelei,
  openPeeps,
  personas,
} from '@dicebear/collection';
import { createAvatar } from '@dicebear/core';
import { ErrorCode } from '@jrs/shared';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { AppConfigService } from '../core/config/config.service';
import { BadRequestAppException } from '../core/exceptions/app.exception';

const AVATAR_STYLES: Record<string, any> = {
  avataaars,
  lorelei,
  adventurer,
  openpeeps: openPeeps,
  personas,
  bottts,
  funemoji: funEmoji,
};

@Injectable()
export class MediaService implements OnModuleInit {
  private readonly logger = new Logger(MediaService.name);
  private readonly uploadDir: string;
  private readonly storageDriver: 'local' | 'cloudinary';
  private readonly baseUrl: string;
  private readonly isProd: boolean;

  constructor(private readonly configService: AppConfigService) {
    const { nodeEnv, port } = configService.app;
    const {
      storageDriver,
      uploadDir,
      appUrl,
      cloudinary: cld,
    } = configService.media;

    this.isProd = nodeEnv === 'production';
    this.storageDriver = storageDriver;

    const host = appUrl ?? `http://localhost:${port}`;
    this.baseUrl = host.replace(/\/$/, '');

    this.uploadDir = uploadDir
      ? path.resolve(uploadDir)
      : path.join(process.cwd(), 'uploads');

    if (cld.cloudName && cld.apiKey && cld.apiSecret) {
      cloudinary.config({
        cloud_name: cld.cloudName,
        api_key: cld.apiKey,
        api_secret: cld.apiSecret,
        secure: true,
      });
      this.logger.log(`Cloudinary configured for cloud "${cld.cloudName}".`);
    } else if (this.storageDriver === 'cloudinary') {
      this.logger.warn(
        'Cloudinary credentials are not configured. Falling back to local storage driver.',
      );
    }
  }

  async onModuleInit() {
    await this.ensureDirectoriesExist();
    this.logger.log(
      `MediaService initialized [Driver: ${this.storageDriver}] (Local storage path: ${this.uploadDir})`,
    );
  }

  private async ensureDirectoriesExist(): Promise<void> {
    try {
      const avatarsDir = path.join(this.uploadDir, 'avatars');
      await fs.promises.mkdir(avatarsDir, { recursive: true });
    } catch (err) {
      this.logger.error(
        `Failed to ensure upload directories exist: ${(err as Error)?.message}`,
      );
    }
  }

  /**
   * Upload an avatar image provided via Multer.
   */
  async uploadAvatar(file: Express.Multer.File): Promise<string> {
    if (!file?.buffer) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }

    const allowedMimeTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/svg+xml',
      'image/gif',
    ];
    if (!allowedMimeTypes.includes(file.mimetype)) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }

    if (this.shouldUseCloudinary()) {
      try {
        return await this.uploadBufferToCloudinary(
          file.buffer,
          'avatars',
          file.mimetype,
        );
      } catch (err) {
        if (this.isProd) {
          throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
        }
        this.logger.warn(
          `Cloudinary upload failed for avatar (${(err as Error)?.message}). Falling back to local storage in development.`,
        );
        return this.saveBufferLocally(
          file.buffer,
          'avatars',
          file.originalname,
          file.mimetype,
        );
      }
    }

    if (this.isProd) {
      throw new BadRequestAppException(ErrorCode.BAD_REQUEST);
    }

    return this.saveBufferLocally(
      file.buffer,
      'avatars',
      file.originalname,
      file.mimetype,
    );
  }

  /**
   * Generates a unique cartoon illustration avatar (SVG) based on a user's name/identifier and gender, and persists it.
   */
  async generateAndSaveDefaultAvatar(
    seedName: string,
    identifier?: string,
    gender?: 'MALE' | 'FEMALE' | string,
  ): Promise<string> {
    const chosenStyleKey = this.configService.media.avatarStyle.toLowerCase();

    const selectedStyle = AVATAR_STYLES[chosenStyleKey] || avataaars;

    const normalizedGender = gender ? gender.toUpperCase() : undefined;
    const isMale = normalizedGender === 'MALE';
    const isFemale = normalizedGender === 'FEMALE';

    const avatarOptions: Record<string, any> = {
      seed: seedName || identifier || 'Member',
      backgroundColor: [
        'b6e3f4',
        'c0aede',
        'd1d4f9',
        'ffd5dc',
        'ffdfbf',
        'd1f4e0',
        'e2d4f9',
        'fed1d6',
      ],
    };

    if (chosenStyleKey === 'avataaars') {
      if (isMale) {
        avatarOptions.top = [
          'shortCurly',
          'shortFlat',
          'shortRound',
          'shortWaved',
          'theCaesar',
          'theCaesarAndSidePart',
          'shavedSides',
          'sides',
          'dreads01',
          'dreads02',
          'frizzle',
          'shaggy',
          'shaggyMullet',
        ];
        avatarOptions.facialHair = [
          'beardLight',
          'beardMedium',
          'beardMajestic',
          'moustacheFancy',
          'moustacheMagnum',
        ];
        avatarOptions.facialHairProbability = 35;
      } else if (isFemale) {
        avatarOptions.top = [
          'longButNotTooLong',
          'straight01',
          'straight02',
          'straightAndStrand',
          'curvy',
          'curly',
          'bob',
          'bun',
          'miaWallace',
          'fro',
          'froBand',
          'dreads',
          'bigHair',
        ];
        avatarOptions.facialHairProbability = 0;
      }
    } else if (chosenStyleKey === 'lorelei') {
      if (isMale) {
        avatarOptions.beardProbability = 35;
        avatarOptions.hairAccessoriesProbability = 0;
        avatarOptions.earringsProbability = 5;
      } else if (isFemale) {
        avatarOptions.beardProbability = 0;
        avatarOptions.hairAccessoriesProbability = 40;
        avatarOptions.earringsProbability = 60;
      }
    } else if (chosenStyleKey === 'personas') {
      if (isMale) {
        avatarOptions.facialHairProbability = 35;
      } else if (isFemale) {
        avatarOptions.facialHairProbability = 0;
      }
    }

    const avatar = createAvatar(selectedStyle, avatarOptions);

    if (this.shouldUseCloudinary()) {
      try {
        const svgString = avatar.toString();
        const buffer = Buffer.from(svgString, 'utf-8');
        return await this.uploadBufferToCloudinary(
          buffer,
          'avatars',
          'image/svg+xml',
        );
      } catch (err) {
        this.logger.warn(
          `Cloudinary upload failed for default avatar (${(err as Error)?.message}).`,
        );
        if (this.isProd) {
          this.logger.log(
            `Using embedded SVG data URI fallback for avatar on production (zero disk writes).`,
          );
          return avatar.toDataUri();
        }
      }
    }

    if (this.isProd) {
      // In production without Cloudinary, return standalone SVG data URI directly (zero disk writes)
      return avatar.toDataUri();
    }

    const svgString = avatar.toString();
    const buffer = Buffer.from(svgString, 'utf-8');
    const safeBaseName = (identifier || seedName || 'avatar')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-');
    const filename = `${safeBaseName}-${Date.now()}.svg`;

    return this.saveBufferLocally(buffer, 'avatars', filename, 'image/svg+xml');
  }

  /**
   * Determines whether to upload to Cloudinary.
   */
  private shouldUseCloudinary(): boolean {
    const { cloudName, apiKey, apiSecret } =
      this.configService.media.cloudinary;
    return (
      this.storageDriver === 'cloudinary' &&
      Boolean(cloudName) &&
      Boolean(apiKey) &&
      Boolean(apiSecret)
    );
  }

  /**
   * Save a file buffer to local disk in dev mode.
   */
  private async saveBufferLocally(
    buffer: Buffer,
    subfolder: string,
    originalName: string,
    mimeType: string,
  ): Promise<string> {
    await this.ensureDirectoriesExist();

    const ext = this.resolveExtension(originalName, mimeType);
    const uniqueName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}${ext}`;
    const targetFolder = path.join(this.uploadDir, subfolder);
    await fs.promises.mkdir(targetFolder, { recursive: true });

    const targetFilePath = path.join(targetFolder, uniqueName);
    await fs.promises.writeFile(targetFilePath, buffer);

    this.logger.debug(`Saved local media file to: ${targetFilePath}`);
    return `${this.baseUrl}/uploads/${subfolder}/${uniqueName}`;
  }

  /**
   * Stream a buffer upload to Cloudinary in production mode.
   */
  private async uploadBufferToCloudinary(
    buffer: Buffer,
    subfolder: string,
    mimeType: string,
  ): Promise<string> {
    const cloudFolder =
      this.configService.media.cloudinary.folder ?? `lrc-jrs/${subfolder}`;

    const isSvg = mimeType === 'image/svg+xml';

    return new Promise((resolve, reject) => {
      const uploadOptions: Record<string, any> = {
        folder: cloudFolder,
        resource_type: 'image',
      };

      // For SVG avatars, request PNG format from Cloudinary so it serves inline without attachment header
      if (isSvg) {
        uploadOptions.format = 'png';
      }

      const uploadStream = cloudinary.uploader.upload_stream(
        uploadOptions,
        (error: any, result: UploadApiResponse | undefined) => {
          if (error || !result) {
            this.logger.error(
              `Cloudinary upload failed: ${error?.message || 'Unknown error'}`,
            );
            return reject(new BadRequestAppException(ErrorCode.BAD_REQUEST));
          }
          this.logger.debug(
            `Uploaded media to Cloudinary: ${result.secure_url}`,
          );
          resolve(result.secure_url);
        },
      );

      uploadStream.end(buffer);
    });
  }

  /**
   * Helper to derive file extension from filename or mime type.
   */
  private resolveExtension(filename: string, mimeType: string): string {
    const ext = path.extname(filename);
    if (ext && ext.length <= 5) {
      return ext.toLowerCase();
    }
    switch (mimeType) {
      case 'image/jpeg':
        return '.jpg';
      case 'image/png':
        return '.png';
      case 'image/webp':
        return '.webp';
      case 'image/svg+xml':
        return '.svg';
      case 'image/gif':
        return '.gif';
      default:
        return '.png';
    }
  }
}
