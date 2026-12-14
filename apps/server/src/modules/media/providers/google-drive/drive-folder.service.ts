import { Inject, Injectable } from '@nestjs/common';
import {
  DOCUMENT_STORAGE,
  type DocumentStorageProvider,
} from '../../media-storage.interface';
import type { IDriveFolderItem } from './google-drive.types';

@Injectable()
export class DriveFolderService {
  constructor(
    @Inject(DOCUMENT_STORAGE)
    private readonly storage: DocumentStorageProvider,
  ) {}

  isConfigured(): boolean {
    return this.storage.isConfigured?.() ?? true;
  }

  listFolders(): Promise<IDriveFolderItem[]> {
    return this.storage.listFolders();
  }

  createFolder(name: string, parentId?: string): Promise<IDriveFolderItem> {
    return this.storage.createFolder(name, parentId);
  }

  renameFolder(folderId: string, name: string): Promise<IDriveFolderItem> {
    return this.storage.renameFolder(folderId, name);
  }

  deleteFolder(folderId: string): Promise<boolean> {
    return this.storage.deleteFolder(folderId);
  }
}
