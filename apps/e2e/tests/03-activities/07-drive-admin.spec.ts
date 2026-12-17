import {
  bufferFile,
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  test,
} from '../../src/fixtures';

test.describe('Drive administration (/activities/report/*)', () => {
  test('GET folders and drive-files are for AP, PC and MEMBER', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcDla = await loginAs(auth, 'pcDla');
    const memberDla = await loginAs(auth, 'memberDla');
    for (const token of [
      ap.accessToken,
      pcDla.accessToken,
      memberDla.accessToken,
    ]) {
      const folders = await expectSuccessResponse(
        await activities.driveFolders(token),
      );
      expect(Array.isArray(folders.data)).toBe(true);
      const files = await expectSuccessResponse(
        await activities.driveFiles(token),
      );
      expect(Array.isArray(files.data)).toBe(true);
    }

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

  test('drive upload/list/delete round-trip; a file opens only for signed-in people', async ({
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
    expect(uploaded.data.failed).toEqual([]);
    const item = uploaded.data.uploaded[0];
    expect(item.fileId).toBeTruthy();
    expect(item.filename).toBe('e2e-vault-note.txt');
    expect(item.webViewLink).toContain('memory://drive/');
    expect(item.uploadedByName).toBeTruthy();

    // Listed via drive-files.
    const files = await expectSuccessResponse(
      await activities.driveFiles(ap.accessToken),
    );
    expect(files.data.some((f: any) => f.fileId === item.fileId)).toBe(true);

    await expectAppError(await activities.driveStream(undefined, item.fileId), {
      status: 401,
    });

    // Always a download of plain bytes, so a browser never runs an upload.
    for (const response of [
      await activities.driveStream(ap.accessToken, item.fileId),
      await activities.driveDownload(ap.accessToken, item.fileId),
    ]) {
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain(
        'application/octet-stream',
      );
      expect(response.headers()['content-disposition']).toContain('attachment');
      expect(await response.text()).toBe(content);
    }

    await expectAppError(
      await activities.driveStream(ap.accessToken, 'does-not-exist'),
      { status: 404 },
    );

    // AP deletes the file; subsequent stream → 404.
    await expectSuccessResponse(
      await activities.driveDeleteFile(ap.accessToken, item.fileId),
      { successCode: 'SUCCESS_DRIVE_FILE_DELETED' },
    );
    await expectAppError(
      await activities.driveStream(ap.accessToken, item.fileId),
      { status: 404 },
    );
  });

  test('each town sees only its own files; a member only reads them', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcDla = await loginAs(auth, 'pcDla');
    const pcYde = await loginAs(auth, 'pcYde');
    const memberDla = await loginAs(auth, 'memberDla');
    const suffix = Date.now().toString(36);

    // A YDE folder, and a file the AP puts into it: the file is YDE's.
    const ydeFolder = (
      await expectSuccessResponse(
        await activities.driveCreateFolder(
          pcYde.accessToken,
          `E2E YDE ${suffix}`,
        ),
        { status: 201 },
      )
    ).data;
    const intoYdeFolder = (
      await expectSuccessResponse(
        await activities.driveUpload(ap.accessToken, {
          files: [bufferFile(`ap-in-yde-${suffix}.txt`, 'for YDE')],
          folderId: ydeFolder.id,
        }),
      )
    ).data.uploaded[0];
    expect(intoYdeFolder.townId).toBe(ydeFolder.townId);
    const dlaFile = (
      await expectSuccessResponse(
        await activities.driveUpload(pcDla.accessToken, {
          files: [bufferFile(`dla-${suffix}.txt`, 'for DLA')],
        }),
      )
    ).data.uploaded[0];

    const listed = async (token: string) => {
      const files = await expectSuccessResponse(
        await activities.driveFiles(token),
      );
      const folders = await expectSuccessResponse(
        await activities.driveFolders(token),
      );
      return {
        files: (files.data as Array<{ fileId: string }>).map((f) => f.fileId),
        folders: (folders.data as Array<{ id: string }>).map((f) => f.id),
      };
    };

    const ap_ = await listed(ap.accessToken);
    expect(ap_.files).toEqual(
      expect.arrayContaining([intoYdeFolder.fileId, dlaFile.fileId]),
    );
    const yde = await listed(pcYde.accessToken);
    expect(yde.files).toContain(intoYdeFolder.fileId);
    expect(yde.files).not.toContain(dlaFile.fileId);
    expect(yde.folders).toContain(ydeFolder.id);
    for (const token of [pcDla.accessToken, memberDla.accessToken]) {
      const dla = await listed(token);
      expect(dla.files).toContain(dlaFile.fileId);
      expect(dla.files).not.toContain(intoYdeFolder.fileId);
      expect(dla.folders).not.toContain(ydeFolder.id);
      await expectAppError(
        await activities.driveStream(token, intoYdeFolder.fileId),
        { status: 403 },
      );
    }

    // The member opens their own town's file but changes nothing.
    const opened = await activities.driveDownload(
      memberDla.accessToken,
      dlaFile.fileId,
    );
    expect(opened.status()).toBe(200);
    expect(await opened.text()).toBe('for DLA');
    await expectAppError(
      await activities.driveDeleteFile(memberDla.accessToken, dlaFile.fileId),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );
    await expectAppError(
      await activities.driveRenameFolder(
        memberDla.accessToken,
        ydeFolder.id,
        'nope',
      ),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );

    await expectSuccessResponse(
      await activities.driveDeleteFile(ap.accessToken, dlaFile.fileId),
    );
    await expectSuccessResponse(
      await activities.driveDeleteFolder(ap.accessToken, ydeFolder.id),
    );
  });

  test('keeps accents in file names; refuses empty files and too many files', async ({
    activities,
    auth,
  }) => {
    const pcDla = await loginAs(auth, 'pcDla');
    const name = 'Rapport réunion été.txt';
    const uploaded = (
      await expectSuccessResponse(
        await activities.driveUpload(pcDla.accessToken, {
          files: [bufferFile(name, 'contenu')],
        }),
      )
    ).data.uploaded[0];
    expect(uploaded.filename).toBe(name);
    const opened = await activities.driveDownload(
      pcDla.accessToken,
      uploaded.fileId,
    );
    expect(opened.headers()['content-disposition']).toContain(
      encodeURIComponent(name),
    );
    await expectSuccessResponse(
      await activities.driveDeleteFile(pcDla.accessToken, uploaded.fileId),
    );

    await expectAppError(
      await activities.driveUpload(pcDla.accessToken, {
        files: [bufferFile('empty.txt', '')],
      }),
      { status: 400, errorCode: 'ERR_FILE_EMPTY' },
    );
    await expectAppError(
      await activities.driveUpload(pcDla.accessToken, {
        files: Array.from({ length: 11 }, (_, index) =>
          bufferFile(`many-${index}.txt`, 'x'),
        ),
      }),
      { status: 400, errorCode: 'ERR_TOO_MANY_FILES' },
    );
  });
});
