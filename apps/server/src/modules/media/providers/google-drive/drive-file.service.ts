import { Inject, Injectable } from '@nestjs/common';
import {
  DOCUMENT_STORAGE,
  type DocumentStorageProvider,
} from '../../media-storage.interface';
import type {
  IDriveFileItem,
  IDriveFileResult,
  IDriveFileStream,
  IDriveFileUploadOptions,
} from './google-drive.types';

@Injectable()
export class DriveFileService {
  constructor(
    @Inject(DOCUMENT_STORAGE)
    private readonly storage: DocumentStorageProvider,
  ) {}

  isConfigured(): boolean {
    return this.storage.isConfigured?.() ?? true;
  }

  listFiles(folderId?: string): Promise<IDriveFileItem[]> {
    return this.storage.listFiles(folderId);
  }

  uploadFile(options: IDriveFileUploadOptions): Promise<IDriveFileResult> {
    return this.storage.uploadFile(options);
  }

  deleteFile(fileId: string): Promise<boolean> {
    return this.storage.deleteFile(fileId);
  }

  removePublicPermissions(fileId: string): Promise<void> {
    return this.storage.removePublicPermissions(fileId);
  }

  getFileStream(fileId: string): Promise<IDriveFileStream | null> {
    return this.storage.getFileStream(fileId);
  }
}
