import { Injectable } from '@nestjs/common';
import axios from 'axios';
import type { DocumentStorageProvider } from '../../media-storage.interface';
import type {
  IDriveFileItem,
  IDriveFileResult,
  IDriveFileStream,
  IDriveFileUploadOptions,
  IDriveFolderItem,
} from './google-drive.types';
import { GoogleDriveAuthClient } from './google-drive-auth.client';

const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';

interface DriveApiFile {
  id: string;
  name: string;
  mimeType?: string;
  webViewLink?: string;
  webContentLink?: string;
  size?: string;
  createdTime?: string;
  modifiedTime?: string;
  parents?: string[];
}

@Injectable()
export class GoogleDriveDocumentStorage implements DocumentStorageProvider {
  constructor(private readonly auth: GoogleDriveAuthClient) {}

  isConfigured(): boolean {
    return this.auth.isConfigured;
  }

  async listFolders(): Promise<IDriveFolderItem[]> {
    const token = await this.auth.getAccessToken();
    const files = await this.listAll(token, {
      q: "trashed = false and mimeType = 'application/vnd.google-apps.folder'",
      fields: 'nextPageToken, files(id, name, parents)',
    });
    const byId = new Map(files.map((file) => [file.id, file]));
    const rootId = this.auth.rootFolderId;
    const pathFor = (id: string, visited = new Set<string>()): string => {
      if (visited.has(id)) return '';
      visited.add(id);
      const item = byId.get(id);
      if (!item) return '';
      const parentId = item.parents?.[0];
      if (!parentId || parentId === rootId) return item.name;
      const parentPath = pathFor(parentId, visited);
      return parentPath ? `${parentPath} / ${item.name}` : item.name;
    };
    const folders: IDriveFolderItem[] = rootId
      ? [{ id: rootId, name: 'JRs (Root)', path: 'JRs' }]
      : [];
    for (const file of files) {
      if (file.id === rootId) continue;
      folders.push({
        id: file.id,
        name: file.name,
        path: pathFor(file.id) || file.name,
        parentId: file.parents?.[0],
      });
    }
    return folders.sort((a, b) => {
      if (a.id === rootId) return -1;
      if (b.id === rootId) return 1;
      return a.path.localeCompare(b.path);
    });
  }

  async createFolder(
    name: string,
    parentId?: string,
  ): Promise<IDriveFolderItem> {
    const token = await this.auth.getAccessToken();
    const effectiveParent = this.folderId(parentId);
    const response = await axios.post<DriveApiFile>(
      `${DRIVE_FILES_URL}?supportsAllDrives=true&fields=id,name,parents`,
      {
        name,
        mimeType: 'application/vnd.google-apps.folder',
        parents: effectiveParent ? [effectiveParent] : undefined,
      },
      this.request(token, 10000),
    );
    const created = response.data;
    const parent = (await this.listFolders()).find(
      (folder) => folder.id === created.parents?.[0],
    );
    return {
      id: created.id,
      name: created.name ?? name,
      path: parent
        ? `${parent.path} / ${created.name ?? name}`
        : (created.name ?? name),
      parentId: created.parents?.[0],
    };
  }

  async renameFolder(
    folderId: string,
    name: string,
  ): Promise<IDriveFolderItem> {
    const token = await this.auth.getAccessToken();
    const response = await axios.patch<DriveApiFile>(
      `${DRIVE_FILES_URL}/${folderId}?supportsAllDrives=true&fields=id,name,parents`,
      { name },
      this.request(token, 10000),
    );
    return {
      id: response.data.id,
      name: response.data.name ?? name,
      path: response.data.name ?? name,
      parentId: response.data.parents?.[0],
    };
  }

  async deleteFolder(folderId: string): Promise<boolean> {
    const token = await this.auth.getAccessToken();
    await axios.patch(
      `${DRIVE_FILES_URL}/${folderId}?supportsAllDrives=true`,
      { trashed: true },
      this.request(token, 10000),
    );
    return true;
  }

  async listFiles(folderId?: string): Promise<IDriveFileItem[]> {
    const token = await this.auth.getAccessToken();
    let query =
      "trashed = false and mimeType != 'application/vnd.google-apps.folder'";
    if (folderId && folderId !== 'ALL' && folderId !== 'root') {
      const ids = await this.descendantIds(folderId);
      query += ` and (${[...ids].map((id) => `'${id}' in parents`).join(' or ')})`;
    }
    const files = await this.listAll(token, {
      q: query,
      fields:
        'nextPageToken, files(id, name, mimeType, webViewLink, webContentLink, size, createdTime, modifiedTime, parents)',
      orderBy: 'modifiedTime desc',
    });
    return files.map((file) => ({
      fileId: file.id,
      filename: file.name,
      mimeType: file.mimeType,
      webViewLink:
        file.webViewLink ?? `https://drive.google.com/file/d/${file.id}/view`,
      fileSize: file.size ? Number.parseInt(file.size, 10) : undefined,
      uploadedAt: file.createdTime ?? file.modifiedTime,
      folderId: file.parents?.[0],
    }));
  }

  async uploadFile(
    options: IDriveFileUploadOptions,
  ): Promise<IDriveFileResult> {
    const token = await this.auth.getAccessToken();
    const boundary = `-------lrc-jrs-${Date.now()}`;
    const delimiter = `\r\n--${boundary}\r\n`;
    const folderId = this.folderId(options.folderId);
    const body = Buffer.concat([
      Buffer.from(
        `${delimiter}Content-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
          {
            name: options.filename,
            parents: folderId ? [folderId] : undefined,
          },
        )}`,
      ),
      Buffer.from(
        `${delimiter}Content-Type: ${options.mimeType || 'application/octet-stream'}\r\nContent-Transfer-Encoding: base64\r\n\r\n`,
      ),
      Buffer.from(options.content.toString('base64')),
      Buffer.from(`\r\n--${boundary}--`),
    ]);
    const response = await axios.post<DriveApiFile>(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,webContentLink&supportsAllDrives=true',
      body,
      {
        ...this.request(token, 20000),
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
      },
    );
    const file = response.data;
    return {
      fileId: file.id,
      filename: file.name ?? options.filename,
      webViewLink:
        file.webViewLink ?? `https://drive.google.com/file/d/${file.id}/view`,
      webContentLink: file.webContentLink,
    };
  }

  async deleteFile(fileId: string): Promise<boolean> {
    const token = await this.auth.getAccessToken();
    await axios.patch(
      `${DRIVE_FILES_URL}/${fileId}?supportsAllDrives=true`,
      { trashed: true },
      this.request(token, 8000),
    );
    return true;
  }

  async removePublicPermissions(fileId: string): Promise<void> {
    const token = await this.auth.getAccessToken();
    const response = await axios.get<{
      permissions?: { id: string; type?: string }[];
    }>(`${DRIVE_FILES_URL}/${fileId}/permissions`, {
      params: {
        fields: 'permissions(id,type)',
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
      },
      ...this.request(token, 8000),
    });
    const publicPermissions = (response.data.permissions ?? []).filter(
      (permission) => permission.type === 'anyone' && permission.id,
    );
    await Promise.all(
      publicPermissions.map((permission) =>
        axios.delete(
          `${DRIVE_FILES_URL}/${fileId}/permissions/${permission.id}?supportsAllDrives=true`,
          this.request(token, 8000),
        ),
      ),
    );
  }

  async getFileStream(fileId: string): Promise<IDriveFileStream | null> {
    const token = await this.auth.getAccessToken();
    const metadata = await axios.get<DriveApiFile>(
      `${DRIVE_FILES_URL}/${fileId}?fields=id,name,mimeType,size&supportsAllDrives=true`,
      this.request(token, 8000),
    );
    const file = metadata.data;
    const googleDocument = file.mimeType?.startsWith(
      'application/vnd.google-apps',
    );
    const url = googleDocument
      ? `${DRIVE_FILES_URL}/${fileId}/export?mimeType=application/pdf&supportsAllDrives=true`
      : `${DRIVE_FILES_URL}/${fileId}?alt=media&supportsAllDrives=true`;
    const response = await axios.get<NodeJS.ReadableStream>(url, {
      ...this.request(token, 25000),
      responseType: 'stream',
    });
    let filename = file.name ?? 'document';
    if (googleDocument && !filename.toLowerCase().endsWith('.pdf'))
      filename += '.pdf';
    return {
      stream: response.data,
      filename,
      mimeType: googleDocument
        ? 'application/pdf'
        : (file.mimeType ?? 'application/octet-stream'),
      size: file.size ? Number.parseInt(file.size, 10) : undefined,
    };
  }

  private folderId(folderId?: string): string | undefined {
    return folderId && folderId !== 'ALL' && folderId !== 'root'
      ? folderId
      : this.auth.rootFolderId;
  }

  private async descendantIds(folderId: string): Promise<Set<string>> {
    const folders = await this.listFolders();
    const ids = new Set([folderId]);
    const queue = [folderId];
    while (queue.length) {
      const current = queue.shift()!;
      for (const folder of folders) {
        if (folder.parentId === current && !ids.has(folder.id)) {
          ids.add(folder.id);
          queue.push(folder.id);
        }
      }
    }
    return ids;
  }

  /** Reads every page: Google returns a limited number of items at a time. */
  private async listAll(
    token: string,
    params: { q: string; fields: string; orderBy?: string },
  ): Promise<DriveApiFile[]> {
    const files: DriveApiFile[] = [];
    let pageToken: string | undefined;
    do {
      const { data } = await axios.get<{
        files?: DriveApiFile[];
        nextPageToken?: string;
      }>(DRIVE_FILES_URL, {
        params: {
          ...params,
          supportsAllDrives: true,
          includeItemsFromAllDrives: true,
          pageSize: 1000,
          pageToken,
        },
        ...this.request(token, 10000),
      });
      files.push(...(data.files ?? []));
      pageToken = data.nextPageToken;
    } while (pageToken);
    return files;
  }

  private request(token: string, timeout: number) {
    return {
      headers: { Authorization: `Bearer ${token}` },
      httpsAgent: this.auth.httpsAgent,
      timeout,
    };
  }
}
