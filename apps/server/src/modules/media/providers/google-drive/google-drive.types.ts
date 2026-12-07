/** Existing Drive-shaped API contracts retained for client compatibility. */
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
