import {
  bufferFile,
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  test,
} from '../../src/fixtures';
import {
  cleanupAllActivities,
  completedDates,
  createActivity,
  scheduledDates,
} from './helpers';

// The server rejects overlapping activity windows per town — remove all
// test-created activities after each test so later creates never collide.
test.afterEach(async ({ auth, activities }) => {
  await cleanupAllActivities(auth, activities);
});

const REPORT_A = () =>
  bufferFile(`e2e-report-a-${Date.now().toString(36)}.txt`, 'report alpha');
const REPORT_B = () =>
  bufferFile(`e2e-report-b-${Date.now().toString(36)}.pdf`, '%PDF-1.4 fake');

test.describe('Activities — reports (POST/DELETE /activities/:id/report*)', () => {
  test('rejects upload before the activity is completed', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const activity = await createActivity(activities, ap.accessToken, 'EDA', {
      title: 'E2E Report Early',
      ...scheduledDates(4),
    });
    await expectAppError(
      await activities.uploadReport(ap.accessToken, activity.id, {
        files: [REPORT_A()],
      }),
      { status: 400, errorCode: 'ERR_ACTIVITY_NOT_COMPLETED' },
    );
  });

  test('rejects upload with no files on a completed activity', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const activity = await createActivity(activities, ap.accessToken, 'EDA', {
      title: 'E2E Report No Files',
      ...completedDates(),
    });
    await expectAppError(
      await activities.uploadReport(ap.accessToken, activity.id, { files: [] }),
      { status: 400, errorCode: 'ERR_ACTIVITY_REPORTS_REQUIRED' },
    );
  });

  test('uploads multiple reports, tracks them, and deletes by fileId or all', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcDla = await loginAs(auth, 'pcDla');
    const memberDla = await loginAs(auth, 'memberDla');
    const activity = await createActivity(activities, ap.accessToken, 'DLA', {
      title: 'E2E Report Upload',
      ...completedDates(),
    });

    // MEMBER cannot upload.
    await expectAppError(
      await activities.uploadReport(memberDla.accessToken, activity.id, {
        files: [REPORT_A()],
      }),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );

    // PC(DLA) can upload to a DLA-hosted activity.
    const uploaded = await expectSuccessResponse(
      await activities.uploadReport(pcDla.accessToken, activity.id, {
        files: [REPORT_A(), REPORT_B()],
        summary: 'E2E weekly report',
      }),
      { successCode: 'SUCCESS_ACTIVITY_REPORT_UPLOADED' },
    );
    const data = uploaded.data;
    expect(data.reports).toHaveLength(2);
    expect(data.report.fileId).toBe(data.reports[1].fileId);
    for (const report of data.reports) {
      expect(report.fileId).toBeTruthy();
      expect(report.webViewLink).toContain('memory://drive/');
      expect(report.uploadedByName).toBeTruthy();
      expect(report.summary).toBe('E2E weekly report');
      expect(report.fileSize).toBeGreaterThan(0);
    }

    // Persisted on the activity detail.
    const detail = await expectSuccessResponse(
      await activities.get(ap.accessToken, activity.id),
    );
    expect(detail.data.reports).toHaveLength(2);

    // Delete one file → array shrinks, report falls back to the remaining one.
    const firstFileId = data.reports[0].fileId as string;
    const afterDelete = await expectSuccessResponse(
      await activities.deleteReportFile(
        ap.accessToken,
        activity.id,
        firstFileId,
      ),
      { successCode: 'SUCCESS_ACTIVITY_REPORT_FILE_DELETED' },
    );
    expect(afterDelete.data.reports).toHaveLength(1);
    expect(afterDelete.data.reports[0].fileId).toBe(data.reports[1].fileId);
    expect(afterDelete.data.report.fileId).toBe(data.reports[1].fileId);

    // Delete the last one → cleared.
    const cleared = await expectSuccessResponse(
      await activities.deleteReportFile(
        ap.accessToken,
        activity.id,
        data.reports[1].fileId as string,
      ),
      { successCode: 'SUCCESS_ACTIVITY_REPORT_FILE_DELETED' },
    );
    expect(cleared.data.reports).toEqual([]);
    expect(cleared.data.report).toBeUndefined();

    // Unknown activity → 404.
    await expectAppError(
      await activities.uploadReport(
        ap.accessToken,
        '507f1f77bcf86cd799439011',
        { files: [REPORT_A()] },
      ),
      { status: 404, errorCode: 'ERR_ACTIVITY_NOT_FOUND' },
    );
  });
});
