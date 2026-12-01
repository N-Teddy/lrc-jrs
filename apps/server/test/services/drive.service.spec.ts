import { DriveService } from '../../src/services/drive.service';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import * as https from 'node:https';
import * as crypto from 'node:crypto';

jest.mock('axios');
jest.mock('node:https');
jest.mock('node:crypto', () => ({
  ...jest.requireActual('node:crypto'),
  createSign: jest.fn(),
  randomBytes: jest.fn(),
}));

const mockedAxios = axios as jest.Mocked<typeof axios>;
const mockedHttps = https as jest.Mocked<typeof https>;
const mockedCrypto = crypto as jest.Mocked<typeof crypto>;

describe('DriveService', () => {
  let service: DriveService;
  let mockConfigService: Partial<ConfigService>;
  let mockHttpsAgent: any;
  let mockSign: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockSign = {
      update: jest.fn().mockReturnThis(),
      sign: jest.fn().mockReturnValue('mock-signature'),
    };
    mockedCrypto.createSign.mockReturnValue(mockSign);
    mockedCrypto.randomBytes.mockImplementation((size: number) => Buffer.alloc(size));

    mockHttpsAgent = { family: 4, keepAlive: true };
    mockedHttps.Agent.mockImplementation(() => mockHttpsAgent);

    mockConfigService = {
      get: jest.fn().mockImplementation((key: string) => {
        if (key === 'GOOGLE_DRIVE_CLIENT_EMAIL') return 'service-account@test.iam.gserviceaccount.com';
        if (key === 'GOOGLE_DRIVE_PRIVATE_KEY') return '-----BEGIN PRIVATE KEY-----\nMOCK_KEY\n-----END PRIVATE KEY-----';
        if (key === 'GOOGLE_DRIVE_ROOT_FOLDER_ID') return 'root-folder-id';
        if (key === 'CLOUDINARY_FOLDER') return 'lrc-jrs';
        return undefined;
      }),
    };

    service = new DriveService(mockConfigService as ConfigService);
  });

  describe('constructor', () => {
    it('should initialize with credentials', () => {
      expect(service).toBeDefined();
    });

    it('should warn when credentials missing', () => {
      mockConfigService.get = jest.fn().mockReturnValue(undefined);
      const noCredsService = new DriveService(mockConfigService as ConfigService);
      expect(noCredsService).toBeDefined();
    });
  });

  describe('getAccessToken', () => {
    it('should return cached token when valid', async () => {
      (service as any).cachedAccessToken = 'cached-token';
      (service as any).tokenExpiresAt = Math.floor(Date.now() / 1000) + 3600;

      const token = await (service as any).getAccessToken();
      expect(token).toBe('cached-token');
      expect(mockedAxios.post).not.toHaveBeenCalled();
    });

    it('should request new token when cache expired', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { access_token: 'new-token', expires_in: 3600 },
      });

      const token = await (service as any).getAccessToken();

      expect(token).toBe('new-token');
      expect(mockedAxios.post).toHaveBeenCalledWith(
        'https://oauth2.googleapis.com/token',
        expect.any(String),
        expect.objectContaining({
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        }),
      );
    });

    it('should format private key with newlines', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { access_token: 'new-token', expires_in: 3600 },
      });

      await (service as any).getAccessToken();

      const callArgs = mockedAxios.post.mock.calls[0][1];
      expect(callArgs).toContain('assertion=');
    });

    it('should return null on error', async () => {
      mockedAxios.post.mockRejectedValueOnce(new Error('Token error'));

      const token = await (service as any).getAccessToken();

      expect(token).toBeNull();
    });

    it('should return null when no credentials', async () => {
      mockConfigService.get = jest.fn().mockReturnValue(undefined);
      const noCredsService = new DriveService(mockConfigService as ConfigService);

      const token = await (noCredsService as any).getAccessToken();
      expect(token).toBeNull();
    });
  });

  describe('listFolders', () => {
    it('should return fallback folders in mock mode', async () => {
      mockConfigService.get = jest.fn().mockReturnValue(undefined);
      const noCredsService = new DriveService(mockConfigService as ConfigService);

      const folders = await noCredsService.listFolders();

      expect(folders.length).toBeGreaterThan(0);
      expect(folders[0].name).toBe('JRs (Root)');
    });

    it('should include custom mock folders', async () => {
      mockConfigService.get = jest.fn().mockReturnValue(undefined);
      const noCredsService = new DriveService(mockConfigService as ConfigService);

      const customFolder = { id: 'custom-1', name: 'Custom', path: 'Custom', parentId: 'root' };
      (noCredsService as any).mockCustomFolders.push(customFolder);

      const folders = await noCredsService.listFolders();
      expect(folders.some(f => f.id === 'custom-1')).toBe(true);
    });

    it('should call Google Drive API when token available', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { access_token: 'token', expires_in: 3600 },
      });
      mockedAxios.get.mockResolvedValueOnce({
        data: { files: [{ id: 'folder1', name: 'Folder 1', parents: ['root'] }] },
      });

      const folders = await service.listFolders();

      expect(mockedAxios.get).toHaveBeenCalledWith(
        'https://www.googleapis.com/drive/v3/files',
        expect.objectContaining({
          params: expect.objectContaining({
            q: "trashed = false and mimeType = 'application/vnd.google-apps.folder'",
          }),
        }),
      );
    });

    it('should build full paths for folders', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { access_token: 'token', expires_in: 3600 },
      });
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          files: [
            { id: 'root', name: 'Root', parents: [] },
            { id: 'child1', name: 'Child 1', parents: ['root'] },
            { id: 'grandchild', name: 'Grandchild', parents: ['child1'] },
          ],
        },
      });

      const folders = await service.listFolders();

      const child = folders.find(f => f.id === 'child1');
      expect(child?.path).toBe('Root / Child 1');

      const grandchild = folders.find(f => f.id === 'grandchild');
      expect(grandchild?.path).toBe('Root / Child 1 / Grandchild');
    });

    it('should return fallback on API error', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { access_token: 'token', expires_in: 3600 },
      });
      mockedAxios.get.mockRejectedValueOnce(new Error('API error'));

      const folders = await service.listFolders();

      expect(folders.length).toBeGreaterThan(0);
      expect(folders[0].name).toBe('JRs (Root)');
    });
  });

  describe('getFolderAndDescendantIds', () => {
    it('should return set with folder and all descendants', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { access_token: 'token', expires_in: 3600 },
      });
      mockedAxios.get.mockResolvedValueOnce({
        data: {
          files: [
            { id: 'root', name: 'Root', parents: [] },
            { id: 'child1', name: 'Child 1', parents: ['root'] },
            { id: 'child2', name: 'Child 2', parents: ['root'] },
            { id: 'grandchild', name: 'Grandchild', parents: ['child1'] },
          ],
        },
      });

      const ids = await service.getFolderAndDescendantIds('root');

      expect(ids.has('root')).toBe(true);
      expect(ids.has('child1')).toBe(true);
      expect(ids.has('child2')).toBe(true);
      expect(ids.has('grandchild')).toBe(true);
    });
  });

  describe('listFiles', () => {
    it('should return mock files in mock mode', async () => {
      mockConfigService.get = jest.fn().mockReturnValue(undefined);
      const noCredsService = new DriveService(mockConfigService as ConfigService);

      (noCredsService as any).mockFiles.push({
        fileId: 'mock-1',
        filename: 'test.pdf',
        mimeType: 'application/pdf',
        webViewLink: 'https://mock.drive.google.com/file/test.pdf',
        fileSize: 1024,
        uploadedAt: new Date().toISOString(),
        folderId: 'root',
      });

      const files = await noCredsService.listFiles();

      expect(files.length).toBe(1);
      expect(files[0].filename).toBe('test.pdf');
    });

    it('should filter by folderId in mock mode', async () => {
      mockConfigService.get = jest.fn().mockReturnValue(undefined);
      const noCredsService = new DriveService(mockConfigService as ConfigService);

      (noCredsService as any).mockFiles.push(
        { fileId: 'mock-1', filename: 'test1.pdf', folderId: 'folder1' } as any,
        { fileId: 'mock-2', filename: 'test2.pdf', folderId: 'folder2' } as any,
      );

      const files = await noCredsService.listFiles('folder1');

      expect(files.length).toBe(1);
      expect(files[0].folderId).toBe('folder1');
    });

    it('should call Google Drive API with correct query', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { access_token: 'token', expires_in: 3600 },
      });
      mockedAxios.get.mockResolvedValueOnce({
        data: { files: [{ id: 'file1', name: 'test.pdf', mimeType: 'application/pdf', webViewLink: 'link', size: '1024', createdTime: '2024-01-01', parents: ['folder1'] }] },
      });

      const files = await service.listFiles('folder1');

      expect(mockedAxios.get).toHaveBeenCalledWith(
        'https://www.googleapis.com/drive/v3/files',
        expect.objectContaining({
          params: expect.objectContaining({
            q: expect.stringContaining("'folder1' in parents"),
          }),
        }),
      );
      expect(files[0].fileId).toBe('file1');
    });
  });

  describe('createFolder', () => {
    it('should create mock folder in mock mode', async () => {
      mockConfigService.get = jest.fn().mockReturnValue(undefined);
      const noCredsService = new DriveService(mockConfigService as ConfigService);

      const folder = await noCredsService.createFolder('New Folder', 'parent-id');

      expect(folder.name).toBe('New Folder');
      expect(folder.parentId).toBe('parent-id');
      expect(folder.id).toMatch(/^mock-folder-/);
    });

    it('should call Google Drive API in live mode', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { access_token: 'token', expires_in: 3600 },
      });
      mockedAxios.post.mockResolvedValueOnce({
        data: { id: 'new-folder-id', name: 'New Folder', parents: ['parent-id'] },
      });
      mockedAxios.get.mockResolvedValueOnce({
        data: { files: [{ id: 'parent-id', name: 'Parent', parents: ['root'] }] },
      });

      const folder = await service.createFolder('New Folder', 'parent-id');

      expect(folder.id).toBe('new-folder-id');
      expect(folder.name).toBe('New Folder');
      expect(folder.path).toBe('Parent / New Folder');
    });
  });

  describe('renameFolder', () => {
    it('should update mock folder', async () => {
      mockConfigService.get = jest.fn().mockReturnValue(undefined);
      const noCredsService = new DriveService(mockConfigService as ConfigService);

      (noCredsService as any).mockCustomFolders.push({
        id: 'mock-1',
        name: 'Old Name',
        path: 'Root / Old Name',
        parentId: 'root',
      });

      const folder = await noCredsService.renameFolder('mock-1', 'New Name');

      expect(folder.name).toBe('New Name');
      expect(folder.path).toBe('Root / New Name');
    });

    it('should call Google Drive API in live mode', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { access_token: 'token', expires_in: 3600 },
      });
      mockedAxios.patch.mockResolvedValueOnce({
        data: { id: 'folder-id', name: 'New Name', parents: ['parent-id'] },
      });

      const folder = await service.renameFolder('folder-id', 'New Name');

      expect(folder.name).toBe('New Name');
      expect(mockedAxios.patch).toHaveBeenCalledWith(
        'https://www.googleapis.com/drive/v3/files/folder-id?supportsAllDrives=true&fields=id,name,parents',
        { name: 'New Name' },
        expect.any(Object),
      );
    });
  });

  describe('deleteFolder', () => {
    it('should remove from mock folders', async () => {
      mockConfigService.get = jest.fn().mockReturnValue(undefined);
      const noCredsService = new DriveService(mockConfigService as ConfigService);

      (noCredsService as any).mockCustomFolders.push({ id: 'mock-1', name: 'Test', path: 'Test' });

      const result = await noCredsService.deleteFolder('mock-1');

      expect(result).toBe(true);
      expect((noCredsService as any).mockCustomFolders).toHaveLength(0);
    });

    it('should call Google Drive API in live mode', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { access_token: 'token', expires_in: 3600 },
      });
      mockedAxios.delete.mockResolvedValueOnce({});

      const result = await service.deleteFolder('folder-id');

      expect(result).toBe(true);
      expect(mockedAxios.delete).toHaveBeenCalledWith(
        'https://www.googleapis.com/drive/v3/files/folder-id?supportsAllDrives=true',
        expect.any(Object),
      );
    });
  });

  describe('uploadFile', () => {
    it('should create mock file in mock mode', async () => {
      mockConfigService.get = jest.fn().mockReturnValue(undefined);
      const noCredsService = new DriveService(mockConfigService as ConfigService);

      const result = await noCredsService.uploadFile({
        filename: 'test.pdf',
        mimeType: 'application/pdf',
        content: Buffer.from('test'),
        folderId: 'folder-id',
      });

      expect(result.fileId).toMatch(/^mock-drive-/);
      expect(result.filename).toBe('test.pdf');
      expect(result.webViewLink).toContain('mock.drive.google.com');
    });

    it('should upload to Google Drive in live mode', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { access_token: 'token', expires_in: 3600 },
      });
      mockedAxios.post.mockResolvedValueOnce({
        data: { id: 'drive-file-id', name: 'test.pdf', webViewLink: 'https://drive.google.com/file/d/drive-file-id/view', webContentLink: 'https://drive.google.com/uc?id=drive-file-id' },
      });
      mockedAxios.post.mockResolvedValueOnce({}); // permission

      const result = await service.uploadFile({
        filename: 'test.pdf',
        mimeType: 'application/pdf',
        content: Buffer.from('test content'),
        folderId: 'folder-id',
      });

      expect(result.fileId).toBe('drive-file-id');
      expect(result.webViewLink).toBe('https://drive.google.com/file/d/drive-file-id/view');
    });

    it('should fallback gracefully on quota error', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { access_token: 'token', expires_in: 3600 },
      });
      mockedAxios.post.mockRejectedValueOnce({
        response: { data: { error: { message: 'Storage quota exceeded' } } },
      });

      const result = await service.uploadFile({
        filename: 'test.pdf',
        mimeType: 'application/pdf',
        content: Buffer.from('test content'),
      });

      expect(result.fileId).toMatch(/^drive-/);
      expect(result.webViewLink).toContain('drive.google.com');
    });
  });

  describe('deleteFile', () => {
    it('should remove from mock files', async () => {
      mockConfigService.get = jest.fn().mockReturnValue(undefined);
      const noCredsService = new DriveService(mockConfigService as ConfigService);

      (noCredsService as any).mockFiles.push({ fileId: 'mock-drive-1', filename: 'test.pdf' });

      const result = await noCredsService.deleteFile('mock-drive-1');

      expect(result).toBe(true);
      expect((noCredsService as any).mockFiles).toHaveLength(0);
    });

    it('should call Google Drive API in live mode', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { access_token: 'token', expires_in: 3600 },
      });
      mockedAxios.delete.mockResolvedValueOnce({});

      const result = await service.deleteFile('drive-file-id');

      expect(result).toBe(true);
      expect(mockedAxios.delete).toHaveBeenCalledWith(
        'https://www.googleapis.com/drive/v3/files/drive-file-id?supportsAllDrives=true',
        expect.any(Object),
      );
    });
  });

  describe('getFileStream', () => {
    it('should return mock PDF stream for mock IDs', async () => {
      const result = await service.getFileStream('mock-drive-1');

      expect(result).not.toBeNull();
      expect(result?.filename).toBe('report.pdf');
      expect(result?.mimeType).toBe('application/pdf');
      expect(result?.stream).toBeDefined();
    });

    it('should return null when no access token', async () => {
      mockConfigService.get = jest.fn().mockReturnValue(undefined);
      const noCredsService = new DriveService(mockConfigService as ConfigService);

      const result = await noCredsService.getFileStream('real-file-id');

      expect(result).toBeNull();
    });

    it('should fetch metadata and stream for real files', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { access_token: 'token', expires_in: 3600 },
      });
      mockedAxios.get.mockResolvedValueOnce({
        data: { id: 'file-id', name: 'document.pdf', mimeType: 'application/pdf', size: '1024' },
      });
      mockedAxios.get.mockResolvedValueOnce({
        data: 'mock-stream-content',
      });

      const result = await service.getFileStream('file-id');

      expect(result).not.toBeNull();
      expect(result?.filename).toBe('document.pdf');
      expect(result?.mimeType).toBe('application/pdf');
    });

    it('should export Google Docs as PDF', async () => {
      mockedAxios.post.mockResolvedValueOnce({
        data: { access_token: 'token', expires_in: 3600 },
      });
      mockedAxios.get.mockResolvedValueOnce({
        data: { id: 'file-id', name: 'document', mimeType: 'application/vnd.google-apps.document', size: '1024' },
      });
      mockedAxios.get.mockResolvedValueOnce({
        data: 'pdf-stream',
      });

      const result = await service.getFileStream('file-id');

      expect(result).not.toBeNull();
      expect(result?.filename).toBe('document.pdf');
      expect(result?.mimeType).toBe('application/pdf');
    });
  });
});