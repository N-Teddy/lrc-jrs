import type { DynamicModule, Type } from '@nestjs/common';
import { Module } from '@nestjs/common';
import { AvatarService } from './avatar.service';
import { MediaService } from './media.service';
import {
  DOCUMENT_STORAGE,
  type DocumentStorageProvider,
  IMAGE_STORAGE,
  type ImageStorageProvider,
} from './media-storage.interface';
import { DriveFileService } from './providers/google-drive/drive-file.service';
import { DriveFolderService } from './providers/google-drive/drive-folder.service';
import { GoogleDriveAuthClient } from './providers/google-drive/google-drive-auth.client';

export interface MediaModuleOptions {
  imageProvider: Type<ImageStorageProvider>;
  documentProvider: Type<DocumentStorageProvider>;
}

@Module({})
export class MediaModule {
  static register(options: MediaModuleOptions): DynamicModule {
    return {
      global: true,
      module: MediaModule,
      providers: [
        GoogleDriveAuthClient,
        options.imageProvider,
        options.documentProvider,
        { provide: IMAGE_STORAGE, useExisting: options.imageProvider },
        { provide: DOCUMENT_STORAGE, useExisting: options.documentProvider },
        AvatarService,
        MediaService,
        DriveFileService,
        DriveFolderService,
      ],
      exports: [
        IMAGE_STORAGE,
        DOCUMENT_STORAGE,
        AvatarService,
        MediaService,
        DriveFileService,
        DriveFolderService,
      ],
    };
  }
}
