import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { DriveFolderService } from './drive-folder.service';
import type {
  IDriveFileItem,
  IDriveFileResult,
  IDriveFileStream,
  IDriveFileUploadOptions,
} from './drive-storage.interface';
import { GoogleDriveAuthClient } from './google-drive-auth.client';
import { MockDriveStorageAdapter } from './mock-drive-storage.adapter';

@Injectable()
export class DriveFileService {
  private readonly logger = new Logger(DriveFileService.name);

  constructor(
    private readonly authClient: GoogleDriveAuthClient,
    private readonly folderService: DriveFolderService,
    private readonly mockAdapter: MockDriveStorageAdapter,
  ) {}

  async listFiles(folderId?: string): Promise<IDriveFileItem[]> {
    const accessToken = await this.authClient.getAccessToken();

    let targetIds: Set<string> | null = null;
    if (folderId && folderId !== 'ALL' && folderId !== 'root') {
      targetIds = await this.folderService.getFolderAndDescendantIds(folderId);
    }

    if (!accessToken) {
      return this.mockAdapter.listFiles(folderId, targetIds);
    }

    try {
      let q =
        "trashed = false and mimeType != 'application/vnd.google-apps.folder'";

      if (targetIds && targetIds.size > 0) {
        const parentsClause =
          targetIds.size === 1
            ? `'${folderId}' in parents`
            : `(${Array.from(targetIds)
                .map((id) => `'${id}' in parents`)
                .join(' or ')})`;
        q += ` and ${parentsClause}`;
      }

      const response = await axios.get(
        'https://www.googleapis.com/drive/v3/files',
        {
          params: {
            q,
            fields:
              'files(id, name, mimeType, webViewLink, webContentLink, size, createdTime, modifiedTime, parents)',
            supportsAllDrives: true,
            includeItemsFromAllDrives: true,
            pageSize: 200,
            orderBy: 'modifiedTime desc',
          },
          headers: { Authorization: `Bearer ${accessToken}` },
          httpsAgent: this.authClient.httpsAgent,
          timeout: 10000,
        },
      );

      const files: Array<{
        id: string;
        name: string;
        mimeType?: string;
        webViewLink?: string;
        size?: string;
        createdTime?: string;
        modifiedTime?: string;
        parents?: string[];
      }> = response.data.files || [];

      return files.map((f) => ({
        fileId: f.id,
        filename: f.name,
        mimeType: f.mimeType,
        webViewLink:
          f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
        fileSize: f.size ? parseInt(f.size, 10) : undefined,
        uploadedAt: f.createdTime || f.modifiedTime,
        folderId: f.parents?.[0],
      }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Failed to list Google Drive files: ${msg}`);
      return [];
    }
  }

  async uploadFile(
    options: IDriveFileUploadOptions,
  ): Promise<IDriveFileResult> {
    const accessToken = await this.authClient.getAccessToken();
    if (!accessToken) {
      return this.mockAdapter.uploadFile(options);
    }

    const folderId = options.folderId || this.authClient.rootFolderId;
    const boundary = `-------314159265358979323846_${Date.now()}`;
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;

    const metadata = {
      name: options.filename,
      parents: folderId ? [folderId] : undefined,
    };

    const multipartRequestBody = Buffer.concat([
      Buffer.from(
        `${delimiter}Content-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}`,
      ),
      Buffer.from(
        `${delimiter}Content-Type: ${options.mimeType || 'application/octet-stream'}\r\nContent-Transfer-Encoding: base64\r\n\r\n`,
      ),
      Buffer.from(options.content.toString('base64')),
      Buffer.from(closeDelimiter),
    ]);

    try {
      const uploadRes = await axios.post(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,webContentLink&supportsAllDrives=true',
        multipartRequestBody,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': `multipart/related; boundary=${boundary}`,
          },
          httpsAgent: this.authClient.httpsAgent,
          timeout: 20000,
        },
      );

      const file = uploadRes.data;

      try {
        await axios.post(
          `https://www.googleapis.com/drive/v3/files/${file.id}/permissions?supportsAllDrives=true`,
          { role: 'reader', type: 'anyone' },
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            httpsAgent: this.authClient.httpsAgent,
            timeout: 5000,
          },
        );
      } catch {
        // Permission create is best effort
      }

      return {
        fileId: file.id,
        filename: file.name || options.filename,
        webViewLink:
          file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`,
        webContentLink: file.webContentLink,
      };
    } catch (err: unknown) {
      const error = err as {
        message?: string;
        response?: { data?: { error?: { message?: string } } };
      };
      const errorMsg = error.response?.data?.error?.message || error.message;
      this.logger.warn(
        `Google Drive upload encountered: ${errorMsg}. Falling back to archive mode.`,
      );
      return this.mockAdapter.recordFallbackFile(options, folderId);
    }
  }

  async deleteFile(fileId: string): Promise<boolean> {
    await this.mockAdapter.deleteFile(fileId);

    if (fileId.startsWith('mock-drive-') || fileId.startsWith('drive-')) {
      return true;
    }

    const accessToken = await this.authClient.getAccessToken();
    if (!accessToken) {
      return true;
    }

    try {
      await axios.delete(
        `https://www.googleapis.com/drive/v3/files/${fileId}?supportsAllDrives=true`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          httpsAgent: this.authClient.httpsAgent,
          timeout: 8000,
        },
      );
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to delete Google Drive file ${fileId}: ${msg}`);
      return false;
    }
  }

  async getFileStream(fileId: string): Promise<IDriveFileStream | null> {
    if (fileId.startsWith('mock-drive-') || fileId.startsWith('drive-')) {
      return this.mockAdapter.getFileStream(fileId);
    }

    const accessToken = await this.authClient.getAccessToken();
    if (!accessToken) {
      return null;
    }

    try {
      const metaRes = await axios.get(
        `https://www.googleapis.com/drive/v3/files/${fileId}?fields=id,name,mimeType,size&supportsAllDrives=true`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          httpsAgent: this.authClient.httpsAgent,
          timeout: 8000,
        },
      );

      const meta = metaRes.data;
      const isGoogleDoc = meta.mimeType?.startsWith(
        'application/vnd.google-apps',
      );

      let downloadUrl = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true`;
      let mimeType = meta.mimeType || 'application/octet-stream';
      let filename = meta.name || 'document';

      if (isGoogleDoc) {
        downloadUrl = `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=application/pdf&supportsAllDrives=true`;
        mimeType = 'application/pdf';
        if (!filename.toLowerCase().endsWith('.pdf')) {
          filename += '.pdf';
        }
      }

      const streamRes = await axios.get(downloadUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
        responseType: 'stream',
        httpsAgent: this.authClient.httpsAgent,
        timeout: 25000,
      });

      return {
        stream: streamRes.data,
        filename,
        mimeType,
        size: meta.size ? parseInt(meta.size, 10) : undefined,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `Failed to get file stream for Google Drive file ${fileId}: ${msg}`,
      );
      return null;
    }
  }
}
