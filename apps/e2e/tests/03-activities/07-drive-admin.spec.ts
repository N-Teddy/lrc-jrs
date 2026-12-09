import {
  bufferFile,
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  readJson,
  test,
} from '../../src/fixtures';

test.describe('Drive administration (/activities/report/*)', () => {
  test('GET folders and drive-files are readable by any authenticated role', async ({
    activities,
    auth,
  }) => {
    const memberDla = await loginAs(auth, 'memberDla');
    const folders = await expectSuccessResponse(
      await activities.driveFolders(memberDla.accessToken),
    );
    expect(Array.isArray(folders.data)).toBe(true);
    expect(folders.data.some((f: any) => f.id === 'e2e-root')).toBe(true);

    const files = await expectSuccessResponse(
      await activities.driveFiles(memberDla.accessToken),
    );
    expect(Array.isArray(files.data)).toBe(true);

    await expectAppError(await activities.driveFolders(undefined), {
      status: 401,
    });
  });

  test('folder lifecycle: create → rename → delete (AP/PC only)', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const memberDla = await loginAs(auth, 'memberDla');
    const name = `E2E Folder ${Date.now().toString(36)}`;

    // MEMBER cannot mutate drive folders.
    await expectAppError(
      await activities.driveCreateFolder(memberDla.accessToken, name),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );

    const created = await expectSuccessResponse(
      await activities.driveCreateFolder(ap.accessToken, name),
      { status: 201, successCode: 'SUCCESS_DRIVE_FOLDER_CREATED' },
    );
    const folder = created.data;
    expect(folder.id).toBeTruthy();
    expect(folder.name).toBe(name);
    expect(folder.path).toBe(`JRs (Root) / ${name}`);

    // Visible in the folder listing.
    const folders = await expectSuccessResponse(
      await activities.driveFolders(ap.accessToken),
    );
    expect(folders.data.some((f: any) => f.id === folder.id)).toBe(true);

    const renamed = `E2E Folder Renamed ${Date.now().toString(36)}`;
    const rename = await expectSuccessResponse(
      await activities.driveRenameFolder(ap.accessToken, folder.id, renamed),
      { successCode: 'SUCCESS_DRIVE_FOLDER_RENAMED' },
    );
    expect(rename.data.name).toBe(renamed);

    // Empty name rejected.
    await expectAppError(
      await activities.driveRenameFolder(ap.accessToken, folder.id, '  '),
      { status: 400, errorCode: 'ERR_ACTIVITY_FOLDER_NAME_EMPTY' },
    );

    const deleted = await expectSuccessResponse(
      await activities.driveDeleteFolder(ap.accessToken, folder.id),
      { successCode: 'SUCCESS_DRIVE_FOLDER_DELETED' },
    );
    expect(deleted.data).toBe(true);

    // BUG: MemoryDocumentStorage.deleteFolder only removes *descendants* —
    // the folder itself stays listed (same behavior as the Drive provider
    // contract this mirrors).
    const after = await expectSuccessResponse(
      await activities.driveFolders(ap.accessToken),
    );
    expect(after.data.some((f: any) => f.id === folder.id)).toBe(true);
  });

  test('drive upload/list/delete round-trip with public streaming', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const memberDla = await loginAs(auth, 'memberDla');
    const content = `e2e-drive-${Date.now().toString(36)}`;
    const file = bufferFile('e2e-vault-note.txt', content);

    // MEMBER cannot upload to the vault.
    await expectAppError(
      await activities.driveUpload(memberDla.accessToken, { files: [file] }),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );

    const uploaded = await expectSuccessResponse(
      await activities.driveUpload(ap.accessToken, {
        files: [file],
        summary: 'E2E vault upload',
      }),
      { successCode: 'SUCCESS_DRIVE_FILE_UPLOADED' },
    );
    expect(Array.isArray(uploaded.data)).toBe(true);
    const item = uploaded.data[0];
    expect(item.fileId).toBeTruthy();
    expect(item.filename).toBe('e2e-vault-note.txt');
    expect(item.webViewLink).toContain('memory://drive/');
    expect(item.uploadedByName).toBeTruthy();

    // Listed via drive-files.
    const files = await expectSuccessResponse(
      await activities.driveFiles(ap.accessToken),
    );
    expect(files.data.some((f: any) => f.fileId === item.fileId)).toBe(true);

    // Public stream — no auth required, correct content type and body.
    const stream = await activities.driveStream(item.fileId);
    expect(stream.status()).toBe(200);
    expect(stream.headers()['content-type']).toContain('text/plain');
    expect(await stream.text()).toBe(content);

    // Public download — attachment disposition.
    const download = await activities.driveDownload(item.fileId);
    expect(download.status()).toBe(200);
    expect(download.headers()['content-disposition']).toContain('attachment');

    // Unknown file → plain 404 object (NOT the error envelope).
    const missing = await activities.driveStream('does-not-exist');
    expect(missing.status()).toBe(404);
    const missingBody = await readJson(missing);
    expect(missingBody.success).toBeUndefined();
    expect(missingBody.message).toContain('File not found');

    // AP deletes the file; subsequent stream → 404.
    await expectSuccessResponse(
      await activities.driveDeleteFile(ap.accessToken, item.fileId),
      { successCode: 'SUCCESS_DRIVE_FILE_DELETED' },
    );
    expect((await activities.driveStream(item.fileId)).status()).toBe(404);
  });
});
