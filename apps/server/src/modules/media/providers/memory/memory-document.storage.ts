import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { Injectable } from '@nestjs/common';
import type { DocumentStorageProvider } from '../../media-storage.interface';
import type {
  IDriveFileItem,
  IDriveFileResult,
  IDriveFileStream,
  IDriveFileUploadOptions,
  IDriveFolderItem,
} from '../google-drive/google-drive.types';

interface MemoryFolder {
  id: string;
  name: string;
  parentId?: string;
}

interface MemoryFile {
  fileId: string;
  filename: string;
  mimeType: string;
  content: Buffer;
  folderId?: string;
  uploadedAt: string;
}

const ROOT_FOLDER_ID = 'e2e-root';
const ROOT_FOLDER_NAME = 'JRs (Root)';

/**
 * In-memory DocumentStorageProvider used by the E2E suite
 * (MEDIA_DOCUMENT_PROVIDER=memory). It implements the same Drive-shaped
 * contract as GoogleDriveDocumentStorage without any network calls, so
 * report/Drive endpoints can be exercised deterministically.
 */
@Injectable()
export class MemoryDocumentStorage implements DocumentStorageProvider {
  private readonly folders = new Map<string, MemoryFolder>();
  private readonly files = new Map<string, MemoryFile>();

  constructor() {
    this.folders.set(ROOT_FOLDER_ID, {
      id: ROOT_FOLDER_ID,
      name: ROOT_FOLDER_NAME,
    });
  }

  isConfigured(): boolean {
    return true;
  }

  async listFolders(): Promise<IDriveFolderItem[]> {
    const folders = [...this.folders.values()].sort((a, b) =>
      a.id === ROOT_FOLDER_ID
        ? -1
        : b.id === ROOT_FOLDER_ID
          ? 1
          : a.name.localeCompare(b.name),
    );
    return folders.map((folder) => ({
      id: folder.id,
      name: folder.name,
      path: this.folderPath(folder),
      parentId: folder.parentId,
    }));
  }

  async createFolder(
    name: string,
    parentId?: string,
  ): Promise<IDriveFolderItem> {
    const effectiveParent = this.effectiveFolderId(parentId);
    const folder: MemoryFolder = {
      id: randomUUID(),
      name,
      parentId: effectiveParent,
    };
    this.folders.set(folder.id, folder);
    return {
      id: folder.id,
      name: folder.name,
      path: this.folderPath(folder),
      parentId: folder.parentId,
    };
  }

  async renameFolder(
    folderId: string,
    name: string,
  ): Promise<IDriveFolderItem> {
    const folder = this.requireFolder(folderId);
    folder.name = name;
    return {
      id: folder.id,
      name: folder.name,
      path: this.folderPath(folder),
      parentId: folder.parentId,
    };
  }

  async deleteFolder(folderId: string): Promise<boolean> {
    this.requireFolder(folderId);
    const descendantIds = this.descendantFolderIds(folderId);
    for (const id of descendantIds) {
      this.folders.delete(id);
      for (const [fileId, file] of this.files) {
        if (file.folderId === id) this.files.delete(fileId);
      }
    }
    return true;
  }

  async listFiles(folderId?: string): Promise<IDriveFileItem[]> {
    let files = [...this.files.values()];
    if (folderId && folderId !== 'ALL' && folderId !== 'root') {
      const ids = this.descendantFolderIds(folderId);
      ids.add(folderId);
      files = files.filter((file) => file.folderId && ids.has(file.folderId));
    }
    return files
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
      .map((file) => ({
        fileId: file.fileId,
        filename: file.filename,
        mimeType: file.mimeType,
        webViewLink: `memory://drive/${file.fileId}`,
        fileSize: file.content.length,
        uploadedAt: file.uploadedAt,
        folderId: file.folderId,
      }));
  }

  async uploadFile(
    options: IDriveFileUploadOptions,
  ): Promise<IDriveFileResult> {
    const file: MemoryFile = {
      fileId: randomUUID(),
      filename: options.filename,
      mimeType: options.mimeType || 'application/octet-stream',
      content: Buffer.from(options.content),
      folderId: this.effectiveFolderId(options.folderId),
      uploadedAt: new Date().toISOString(),
    };
    this.files.set(file.fileId, file);
    return {
      fileId: file.fileId,
      filename: file.filename,
      webViewLink: `memory://drive/${file.fileId}`,
    };
  }

  async deleteFile(fileId: string): Promise<boolean> {
    return this.files.delete(fileId);
  }

  async removePublicPermissions(_fileId: string): Promise<void> {}

  async getFileStream(fileId: string): Promise<IDriveFileStream | null> {
    const file = this.files.get(fileId);
    if (!file) return null;
    return {
      stream: Readable.from(file.content),
      filename: file.filename,
      mimeType: file.mimeType,
      size: file.content.length,
    };
  }

  private effectiveFolderId(folderId?: string): string {
    return folderId && folderId !== 'ALL' && folderId !== 'root'
      ? folderId
      : ROOT_FOLDER_ID;
  }

  private requireFolder(folderId: string): MemoryFolder {
    const folder = this.folders.get(folderId);
    if (!folder) throw new Error(`Drive folder not found: ${folderId}`);
    return folder;
  }

  private descendantFolderIds(folderId: string): Set<string> {
    const ids = new Set<string>();
    const queue = [folderId];
    while (queue.length) {
      const current = queue.shift() as string;
      for (const folder of this.folders.values()) {
        if (folder.parentId === current && !ids.has(folder.id)) {
          ids.add(folder.id);
          queue.push(folder.id);
        }
      }
    }
    return ids;
  }

  private folderPath(folder: MemoryFolder): string {
    const segments: string[] = [];
    let current: MemoryFolder | undefined = folder;
    const visited = new Set<string>();
    while (current && !visited.has(current.id)) {
      visited.add(current.id);
      segments.unshift(current.name);
      current = current.parentId
        ? this.folders.get(current.parentId)
        : undefined;
    }
    return segments.join(' / ');
  }
}
