import axios from 'axios';
import { GoogleDriveDocumentStorage } from '../../src/modules/media/providers/google-drive-document.storage';
import type { GoogleDriveAuthClient } from '../../src/services/drive/google-drive-auth.client';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('GoogleDriveDocumentStorage', () => {
  const auth = {
    getAccessToken: jest.fn().mockResolvedValue('token'),
    rootFolderId: 'root-folder',
    httpsAgent: {},
  } as unknown as jest.Mocked<GoogleDriveAuthClient>;
  let storage: GoogleDriveDocumentStorage;

  beforeEach(() => {
    jest.clearAllMocks();
    auth.getAccessToken.mockResolvedValue('token');
    storage = new GoogleDriveDocumentStorage(auth);
  });

  it('returns real empty Drive results without fabricated folders', async () => {
    mockedAxios.get.mockResolvedValue({ data: { files: [] } });
    await expect(storage.listFolders()).resolves.toEqual([
      { id: 'root-folder', name: 'JRs (Root)', path: 'JRs' },
    ]);
  });

  it('does not turn a failed upload into a successful mock record', async () => {
    mockedAxios.post.mockRejectedValue(new Error('quota exceeded'));
    await expect(
      storage.uploadFile({
        filename: 'report.pdf',
        mimeType: 'application/pdf',
        content: Buffer.from('report'),
      }),
    ).rejects.toThrow('quota exceeded');
  });

  it('uploads and returns the Google Drive record', async () => {
    mockedAxios.post
      .mockResolvedValueOnce({
        data: {
          id: 'file-id',
          name: 'report.pdf',
          webViewLink: 'https://drive.google.com/file/d/file-id/view',
        },
      })
      .mockResolvedValueOnce({ data: {} });

    await expect(
      storage.uploadFile({
        filename: 'report.pdf',
        mimeType: 'application/pdf',
        content: Buffer.from('report'),
      }),
    ).resolves.toMatchObject({ fileId: 'file-id', filename: 'report.pdf' });
  });
});
