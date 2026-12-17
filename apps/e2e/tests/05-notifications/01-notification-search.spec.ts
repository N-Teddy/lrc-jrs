import type { APIRequestContext } from '@playwright/test';
import {
  apiPath,
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  requireTownByCode,
  test,
} from '../../src/fixtures';
import { cleanupAllActivities, createActivity } from '../03-activities/helpers';

interface InboxItem {
  _id: string;
  titleKey: string;
  bodyKey: string;
  bodyParams?: Record<string, string | number>;
}

interface InboxPage {
  data: InboxItem[];
  total: number;
}

async function searchInbox(
  api: APIRequestContext,
  token: string,
  params: Record<string, string>,
): Promise<InboxPage> {
  const query = new URLSearchParams(params).toString();
  const body = await expectSuccessResponse(
    await api.get(apiPath(`/notifications?${query}`), {
      headers: { Authorization: `Bearer ${token}` },
    }),
  );
  return body.data as InboxPage;
}

/**
 * The inbox stores text keys and parameters, not the text itself. The search
 * runs on the server over every notification (not only the loaded page), in
 * the fixed words of both languages and in the stored parameters.
 */
test.describe('GET /api/notifications?q= (search)', () => {
  test.afterEach(async ({ auth, activities }) => {
    await cleanupAllActivities(auth, activities);
  });

  test('rejects a search longer than 100 characters', async ({ api, auth }) => {
    const member = await loginAs(auth, 'memberDla');
    const response = await api.get(
      apiPath(`/notifications?q=${'a'.repeat(101)}`),
      { headers: { Authorization: `Bearer ${member.accessToken}` } },
    );
    await expectAppError(response, { status: 400 });
  });

  test('an empty search returns the whole inbox', async ({ api, auth }) => {
    const member = await loginAs(auth, 'memberDla');
    const all = await searchInbox(api, member.accessToken, {});
    const blank = await searchInbox(api, member.accessToken, { q: '   ' });
    expect(blank.total).toBe(all.total);
  });

  test('finds a notification by its parameters and by its text in French or English', async ({
    api,
    auth,
    activities,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const member = await loginAs(auth, 'memberDla');
    const dla = await requireTownByCode(api, 'DLA');

    // A word no other notification contains, with an accent the search ignores.
    const marker = `Zébulon${Date.now().toString(36)}`;
    const plainMarker = marker.toLowerCase().replace('é', 'e');
    const activity = await createActivity(activities, ap.accessToken, dla.id, {
      title: `${marker} soirée`,
    });

    // The member of the town hears about the new activity.
    await expect
      .poll(
        async () =>
          (await searchInbox(api, member.accessToken, { q: plainMarker }))
            .total,
        { timeout: 10_000 },
      )
      .toBe(1);

    const byParam = await searchInbox(api, member.accessToken, {
      q: plainMarker,
    });
    expect(byParam.data[0].titleKey).toBe(
      'notifications:activity.createdTitle',
    );
    expect(byParam.data[0].bodyParams?.title).toBe(activity.title);

    // Fixed words of the message, in French then in English, with the marker.
    for (const words of ['nouvelle activite', 'NEW ACTIVITY added']) {
      const page = await searchInbox(api, member.accessToken, {
        q: `${plainMarker} ${words}`,
      });
      expect(page.total, `search "${words}"`).toBe(1);
    }

    // Every word must match: a word of another message finds nothing.
    const none = await searchInbox(api, member.accessToken, {
      q: `${plainMarker} cancelled`,
    });
    expect(none.total).toBe(0);
    expect(none.data).toHaveLength(0);
  });

  test('searches beyond the loaded page', async ({ api, auth, activities }) => {
    const ap = await loginAs(auth, 'ap');
    const member = await loginAs(auth, 'memberDla');
    const dla = await requireTownByCode(api, 'DLA');
    const marker = `Pagina${Date.now().toString(36)}`;

    await createActivity(activities, ap.accessToken, dla.id, {
      title: `${marker} one`,
    });
    await createActivity(activities, ap.accessToken, dla.id, {
      title: `${marker} two`,
    });

    await expect
      .poll(
        async () =>
          (await searchInbox(api, member.accessToken, { q: marker })).total,
        { timeout: 10_000 },
      )
      .toBe(2);

    // One per page: the second match is found on page 2.
    const second = await searchInbox(api, member.accessToken, {
      q: marker,
      limit: '1',
      page: '2',
    });
    expect(second.total).toBe(2);
    expect(second.data).toHaveLength(1);
    expect(String(second.data[0].bodyParams?.title)).toContain(marker);
  });
});
