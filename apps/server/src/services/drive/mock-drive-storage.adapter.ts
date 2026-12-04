import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from '../../core/config/config.service';
import type {
  IDriveFileItem,
  IDriveFileResult,
  IDriveFileStream,
  IDriveFileUploadOptions,
  IDriveFolderItem,
  IDriveStorage,
} from './drive-storage.interface';

@Injectable()
export class MockDriveStorageAdapter implements IDriveStorage {
  private readonly logger = new Logger(MockDriveStorageAdapter.name);
  private readonly rootFolderId?: string;
  private mockFiles: IDriveFileItem[] = [];
  private mockCustomFolders: IDriveFolderItem[] = [];

  constructor(configService: AppConfigService) {
    this.rootFolderId = configService.googleDrive.rootFolderId ?? undefined;
  }

  getDefaultFallbackFolders(): IDriveFolderItem[] {
    const rootId = this.rootFolderId || 'mock-root';
    return [
      { id: rootId, name: 'JRs (Root)', path: 'JRs' },
      {
        id: 'mock-reunions',
        name: 'Rapport Reunions Mensuelle',
        path: 'Rapport Reunions Mensuelle',
        parentId: rootId,
      },
      {
        id: 'mock-minutes-2026',
        name: '2026',
        path: 'Rapport Reunions Mensuelle / 2026',
        parentId: 'mock-reunions',
      },
      {
        id: 'mock-minutes-2025',
        name: '2025',
        path: 'Rapport Reunions Mensuelle / 2025',
        parentId: 'mock-reunions',
      },
      {
        id: 'mock-conference',
        name: 'Conference',
        path: 'Conference',
        parentId: rootId,
      },
      {
        id: 'mock-conf-2026',
        name: '2026',
        path: 'Conference / 2026',
        parentId: 'mock-conference',
      },
      {
        id: 'mock-conf-2025',
        name: '2025',
        path: 'Conference / 2025',
        parentId: 'mock-conference',
      },
      {
        id: 'mock-format',
        name: 'Format des Rapport',
        path: 'Format des Rapport',
        parentId: rootId,
      },
      {
        id: 'mock-propositions',
        name: 'Programme Activitees / Propositions',
        path: 'Programme Activitees / Propositions',
        parentId: rootId,
      },
      { id: 'mock-autres', name: 'Autres', path: 'Autres', parentId: rootId },
    ];
  }

  getCustomFolders(): IDriveFolderItem[] {
    return this.mockCustomFolders;
  }

  async listFolders(): Promise<IDriveFolderItem[]> {
    return [...this.getDefaultFallbackFolders(), ...this.mockCustomFolders];
  }

  async createFolder(
    name: string,
    parentId?: string,
  ): Promise<IDriveFolderItem> {
    const rootId = this.rootFolderId || 'mock-root';
    const effectiveParentId =
      parentId && parentId !== 'ALL' && parentId !== 'root' ? parentId : rootId;
    const mockId = `mock-folder-${Date.now()}`;
    const allFolders = await this.listFolders();
    const parentFolder = allFolders.find((f) => f.id === effectiveParentId);
    const folderItem: IDriveFolderItem = {
      id: mockId,
      name,
      path: parentFolder ? `${parentFolder.path} / ${name}` : name,
      parentId: effectiveParentId,
    };
    this.mockCustomFolders.push(folderItem);
    return folderItem;
  }

  async renameFolder(
    folderId: string,
    name: string,
  ): Promise<IDriveFolderItem> {
    const mockIdx = this.mockCustomFolders.findIndex((f) => f.id === folderId);
    if (mockIdx !== -1) {
      this.mockCustomFolders[mockIdx].name = name;
      const parts = this.mockCustomFolders[mockIdx].path.split(' / ');
      parts[parts.length - 1] = name;
      this.mockCustomFolders[mockIdx].path = parts.join(' / ');
      return this.mockCustomFolders[mockIdx];
    }

    return { id: folderId, name, path: name };
  }

  async deleteFolder(folderId: string): Promise<boolean> {
    this.mockCustomFolders = this.mockCustomFolders.filter(
      (f) => f.id !== folderId,
    );
    return true;
  }

  async listFiles(
    _folderId?: string,
    targetFolderIds?: Set<string> | null,
  ): Promise<IDriveFileItem[]> {
    if (targetFolderIds) {
      return this.mockFiles.filter(
        (f) => f.folderId && targetFolderIds.has(f.folderId),
      );
    }
    return this.mockFiles;
  }

  async uploadFile(
    options: IDriveFileUploadOptions,
  ): Promise<IDriveFileResult> {
    this.logger.log(
      `[MOCK DRIVE UPLOAD] File: ${options.filename} (${options.mimeType}) in folder: ${options.folderId || 'root'}`,
    );
    const mockItem: IDriveFileItem = {
      fileId: `mock-drive-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      filename: options.filename,
      mimeType: options.mimeType,
      webViewLink: `https://mock.drive.google.com/file/${encodeURIComponent(options.filename)}`,
      fileSize: options.content.length,
      uploadedAt: new Date().toISOString(),
      folderId: options.folderId,
    };
    this.mockFiles.unshift(mockItem);
    return {
      fileId: mockItem.fileId,
      filename: options.filename,
      webViewLink: mockItem.webViewLink,
    };
  }

  recordFallbackFile(
    options: IDriveFileUploadOptions,
    folderId?: string,
  ): IDriveFileResult {
    const fallbackItem: IDriveFileItem = {
      fileId: `drive-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      filename: options.filename,
      mimeType: options.mimeType,
      webViewLink: `https://drive.google.com/drive/folders/${folderId || this.rootFolderId || ''}`,
      fileSize: options.content.length,
      uploadedAt: new Date().toISOString(),
      folderId: options.folderId,
    };
    this.mockFiles.unshift(fallbackItem);
    return {
      fileId: fallbackItem.fileId,
      filename: options.filename,
      webViewLink: fallbackItem.webViewLink,
    };
  }

  async deleteFile(fileId: string): Promise<boolean> {
    this.mockFiles = this.mockFiles.filter((f) => f.fileId !== fileId);
    if (fileId.startsWith('mock-drive-') || fileId.startsWith('drive-')) {
      this.logger.log(`[MOCK DRIVE DELETE] File ID: ${fileId}`);
    }
    return true;
  }

  async getFileStream(fileId: string): Promise<IDriveFileStream | null> {
    if (!fileId.startsWith('mock-drive-') && !fileId.startsWith('drive-')) {
      return null;
    }
    const { Readable } = await import('node:stream');
    const content = Buffer.from(
      '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Resources<<>>>>endobj\nxref\n0 4\n0000000000 65535 f\n0000000010 00000 n\n0000000053 00000 n\n0000000102 00000 n\ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n178\n%%EOF',
    );
    return {
      stream: Readable.from(content),
      filename: 'report.pdf',
      mimeType: 'application/pdf',
      size: content.length,
    };
  }
}
