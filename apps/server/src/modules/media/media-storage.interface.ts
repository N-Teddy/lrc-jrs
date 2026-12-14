import type {
  IDriveFileItem,
  IDriveFileResult,
  IDriveFileStream,
  IDriveFileUploadOptions,
  IDriveFolderItem,
} from './providers/google-drive/google-drive.types';

export interface ImageUpload {
  content: Buffer;
  filename: string;
  mimeType: string;
  folder?: string;
}

export interface StoredImage {
  url: string;
  key: string;
}

export interface ImageStorageProvider {
  upload(input: ImageUpload): Promise<StoredImage>;
}

export interface DocumentStorageProvider {
  /** Whether the underlying storage credentials are configured and usable. */
  isConfigured?(): boolean;
  listFolders(): Promise<IDriveFolderItem[]>;
  createFolder(name: string, parentId?: string): Promise<IDriveFolderItem>;
  renameFolder(folderId: string, name: string): Promise<IDriveFolderItem>;
  deleteFolder(folderId: string): Promise<boolean>;
  listFiles(folderId?: string): Promise<IDriveFileItem[]>;
  uploadFile(options: IDriveFileUploadOptions): Promise<IDriveFileResult>;
  deleteFile(fileId: string): Promise<boolean>;
  removePublicPermissions(fileId: string): Promise<void>;
  getFileStream(fileId: string): Promise<IDriveFileStream | null>;
}

export const IMAGE_STORAGE = Symbol('IMAGE_STORAGE');
export const DOCUMENT_STORAGE = Symbol('DOCUMENT_STORAGE');
