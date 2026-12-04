export interface IDriveFileUploadOptions {
  filename: string;
  mimeType: string;
  content: Buffer;
  folderId?: string;
}

export interface IDriveFileResult {
  fileId: string;
  filename: string;
  webViewLink?: string;
  webContentLink?: string;
}

export interface IDriveFolderItem {
  id: string;
  name: string;
  path: string;
  parentId?: string;
}

export interface IDriveFileItem {
  fileId: string;
  filename: string;
  mimeType?: string;
  webViewLink?: string;
  fileSize?: number;
  uploadedAt?: string;
  folderId?: string;
}

export interface IDriveFileStream {
  stream: NodeJS.ReadableStream;
  filename: string;
  mimeType: string;
  size?: number;
}

export interface IDriveStorage {
  listFolders(): Promise<IDriveFolderItem[]>;
  createFolder(name: string, parentId?: string): Promise<IDriveFolderItem>;
  renameFolder(folderId: string, name: string): Promise<IDriveFolderItem>;
  deleteFolder(folderId: string): Promise<boolean>;
  listFiles(
    folderId?: string,
    targetFolderIds?: Set<string> | null,
  ): Promise<IDriveFileItem[]>;
  uploadFile(options: IDriveFileUploadOptions): Promise<IDriveFileResult>;
  deleteFile(fileId: string): Promise<boolean>;
  getFileStream(fileId: string): Promise<IDriveFileStream | null>;
}

export const DRIVE_STORAGE = Symbol('DRIVE_STORAGE');
