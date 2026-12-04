import { Global, Module } from '@nestjs/common';
import { DriveFileService } from './drive/drive-file.service';
import { DriveFolderService } from './drive/drive-folder.service';
import { GoogleDriveAuthClient } from './drive/google-drive-auth.client';
import { MockDriveStorageAdapter } from './drive/mock-drive-storage.adapter';
import { MediaService } from './media.service';

@Global()
@Module({
  providers: [
    GoogleDriveAuthClient,
    MockDriveStorageAdapter,
    DriveFolderService,
    DriveFileService,
    MediaService,
  ],
  exports: [DriveFolderService, DriveFileService, MediaService],
})
export class ServicesModule {}
