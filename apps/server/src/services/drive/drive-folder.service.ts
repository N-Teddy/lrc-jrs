import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import type { IDriveFolderItem } from './drive-storage.interface';
import { GoogleDriveAuthClient } from './google-drive-auth.client';
import { MockDriveStorageAdapter } from './mock-drive-storage.adapter';

@Injectable()
export class DriveFolderService {
  private readonly logger = new Logger(DriveFolderService.name);

  constructor(
    private readonly authClient: GoogleDriveAuthClient,
    private readonly mockAdapter: MockDriveStorageAdapter,
  ) {}

  async listFolders(): Promise<IDriveFolderItem[]> {
    const accessToken = await this.authClient.getAccessToken();
    if (!accessToken) {
      return this.mockAdapter.listFolders();
    }

    try {
      const response = await axios.get(
        'https://www.googleapis.com/drive/v3/files',
        {
          params: {
            q: "trashed = false and mimeType = 'application/vnd.google-apps.folder'",
            fields: 'files(id, name, parents)',
            supportsAllDrives: true,
            includeItemsFromAllDrives: true,
            pageSize: 100,
          },
          headers: { Authorization: `Bearer ${accessToken}` },
          httpsAgent: this.authClient.httpsAgent,
          timeout: 8000,
        },
      );

      const files: Array<{ id: string; name: string; parents?: string[] }> =
        response.data.files || [];

      if (files.length === 0) {
        return this.mockAdapter.listFolders();
      }

      const fileMap = new Map<
        string,
        { id: string; name: string; parents?: string[] }
      >();
      for (const f of files) {
        fileMap.set(f.id, f);
      }

      const rootFolderId = this.authClient.rootFolderId;
      const getFullPath = (id: string, visited = new Set<string>()): string => {
        if (visited.has(id)) return '';
        visited.add(id);
        const item = fileMap.get(id);
        if (!item) return '';
        const parentId = item.parents?.[0];
        if (!parentId || parentId === rootFolderId) {
          return item.name;
        }
        const parentPath = getFullPath(parentId, visited);
        return parentPath ? `${parentPath} / ${item.name}` : item.name;
      };

      const folderList: IDriveFolderItem[] = [
        {
          id: rootFolderId || 'root',
          name: 'JRs (Root)',
          path: 'JRs',
          parentId: undefined,
        },
      ];

      for (const f of files) {
        if (f.id === rootFolderId) continue;
        const fullPath = getFullPath(f.id);
        const rawParent = f.parents?.[0];
        folderList.push({
          id: f.id,
          name: f.name,
          path: fullPath || f.name,
          parentId:
            rawParent === rootFolderId ? rootFolderId || 'root' : rawParent,
        });
      }

      for (const custom of this.mockAdapter.getCustomFolders()) {
        if (!folderList.some((f) => f.id === custom.id)) {
          folderList.push(custom);
        }
      }

      folderList.sort((a, b) => {
        if (a.id === rootFolderId) return -1;
        if (b.id === rootFolderId) return 1;
        return a.path.localeCompare(b.path);
      });

      return folderList;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `Failed to list Google Drive folders: ${msg}. Returning fallback folders.`,
      );
      return this.mockAdapter.listFolders();
    }
  }

  async getFolderAndDescendantIds(folderId: string): Promise<Set<string>> {
    const folders = await this.listFolders();
    const result = new Set<string>([folderId]);

    const childrenMap = new Map<string, string[]>();
    for (const f of folders) {
      if (f.parentId) {
        const list = childrenMap.get(f.parentId) || [];
        list.push(f.id);
        childrenMap.set(f.parentId, list);
      }
    }

    const queue = [folderId];
    while (queue.length > 0) {
      const current = queue.shift();
      if (!current) continue;
      for (const child of childrenMap.get(current) || []) {
        if (!result.has(child)) {
          result.add(child);
          queue.push(child);
        }
      }
    }

    return result;
  }

  async createFolder(
    name: string,
    parentId?: string,
  ): Promise<IDriveFolderItem> {
    const rootFolderId = this.authClient.rootFolderId;
    const rootId = rootFolderId || 'mock-root';
    const effectiveParentId =
      parentId && parentId !== 'ALL' && parentId !== 'root' ? parentId : rootId;

    const accessToken = await this.authClient.getAccessToken();
    if (!accessToken) {
      return this.mockAdapter.createFolder(name, parentId);
    }

    try {
      const response = await axios.post(
        'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name,parents',
        {
          name,
          mimeType: 'application/vnd.google-apps.folder',
          parents:
            effectiveParentId && effectiveParentId !== 'mock-root'
              ? [effectiveParentId]
              : rootFolderId
                ? [rootFolderId]
                : undefined,
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          httpsAgent: this.authClient.httpsAgent,
          timeout: 10000,
        },
      );

      const created = response.data;
      const allFolders = await this.listFolders();
      const parentFolder = allFolders.find(
        (f) => f.id === (created.parents?.[0] || effectiveParentId),
      );
      return {
        id: created.id,
        name: created.name || name,
        path: parentFolder ? `${parentFolder.path} / ${name}` : name,
        parentId: created.parents?.[0] || effectiveParentId,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to create Google Drive folder: ${msg}`);
      return this.mockAdapter.createFolder(name, effectiveParentId);
    }
  }

  async renameFolder(
    folderId: string,
    name: string,
  ): Promise<IDriveFolderItem> {
    const customMatch = this.mockAdapter
      .getCustomFolders()
      .find((f) => f.id === folderId);
    if (customMatch) {
      return this.mockAdapter.renameFolder(folderId, name);
    }

    const accessToken = await this.authClient.getAccessToken();
    if (!accessToken || folderId.startsWith('mock-')) {
      return this.mockAdapter.renameFolder(folderId, name);
    }

    try {
      const response = await axios.patch(
        `https://www.googleapis.com/drive/v3/files/${folderId}?supportsAllDrives=true&fields=id,name,parents`,
        { name },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          httpsAgent: this.authClient.httpsAgent,
          timeout: 10000,
        },
      );
      const updated = response.data;
      return {
        id: updated.id,
        name: updated.name || name,
        path: updated.name || name,
        parentId: updated.parents?.[0],
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to rename Google Drive folder: ${msg}`);
      return { id: folderId, name, path: name };
    }
  }

  async deleteFolder(folderId: string): Promise<boolean> {
    await this.mockAdapter.deleteFolder(folderId);

    const accessToken = await this.authClient.getAccessToken();
    if (!accessToken || folderId.startsWith('mock-')) {
      return true;
    }

    try {
      await axios.delete(
        `https://www.googleapis.com/drive/v3/files/${folderId}?supportsAllDrives=true`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          httpsAgent: this.authClient.httpsAgent,
          timeout: 10000,
        },
      );
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `Failed to delete Google Drive folder ${folderId}: ${msg}`,
      );
      return false;
    }
  }
}
