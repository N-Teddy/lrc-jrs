import {
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  PRINCIPALS,
  requireTownByCode,
  test,
} from '../../src/fixtures';
import { apiPath } from '../../src/platform/api-client';
import { TINY_PNG } from '../../src/platform/multipart';
import { emailTextCandidates } from '../01-auth/helpers';
import { createMember } from './helpers';

test.describe('Users — update member (PATCH /users/:id)', () => {
  test('AP updates profile fields and they persist', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');
    const member = await createMember(users, ap.accessToken, {
      homeTownId: eda.id,
    });

    const response = await users.update(ap.accessToken, member.id, {
      fullName: 'E2E Renamed Member',
      gender: 'FEMALE',
      integrationDate: '09-2026',
    });
    const body = await expectSuccessResponse(response, {
      successCode: 'SUCCESS_MEMBER_UPDATED',
    });
    expect(body.data.fullName).toBe('E2E Renamed Member');
    expect(body.data.gender).toBe('FEMALE');
    // A month is stored as its first day, like the date picker writes it.
    expect(body.data.integrationDate).toBe('2026-09-01');
    const picked = await expectSuccessResponse(
      await users.update(ap.accessToken, member.id, {
        integrationDate: '2025-03-14',
      }),
    );
    expect(picked.data.integrationDate).toBe('2025-03-14');
    for (const integrationDate of ['13-2026', '2026-9-1', 'sept 2026']) {
      await expectAppError(
        await users.update(ap.accessToken, member.id, { integrationDate }),
        { status: 400 },
      );
    }

    const detail = await expectSuccessResponse(
      await users.get(ap.accessToken, member.id),
    );
    expect(detail.data.fullName).toBe('E2E Renamed Member');

    const langUpdate = await users.update(ap.accessToken, member.id, {
      preferredLanguage: 'en',
    });
    const langBody = await expectSuccessResponse(langUpdate, {
      successCode: 'SUCCESS_MEMBER_UPDATED',
    });
    expect(langBody.data.preferredLanguage).toBe('en');
  });

  test('updates phone number with sanitization', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');
    const member = await createMember(users, ap.accessToken, {
      homeTownId: eda.id,
    });

    const response = await users.update(ap.accessToken, member.id, {
      phoneNumber: '+237 699 11 22 33',
    });
    const body = await expectSuccessResponse(response, {
      successCode: 'SUCCESS_MEMBER_UPDATED',
    });
    expect(body.data.phoneNumber).toBe('237699112233');
  });

  test('rejects phone/email that collide with another member', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');
    const member = await createMember(users, ap.accessToken, {
      homeTownId: eda.id,
    });

    const dupPhone = await users.update(ap.accessToken, member.id, {
      phoneNumber: '+237679000004', // memberDla
    });
    await expectAppError(dupPhone, {
      status: 409,
      errorCode: 'ERR_MEMBER_ALREADY_EXISTS',
    });

    const dupEmail = await users.update(ap.accessToken, member.id, {
      email: PRINCIPALS.memberDla.identifier,
    });
    await expectAppError(dupEmail, {
      status: 409,
      errorCode: 'ERR_MEMBER_ALREADY_EXISTS',
    });
  });

  test('re-validates age when dateOfBirth changes', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');
    const member = await createMember(users, ap.accessToken, {
      homeTownId: eda.id,
    });

    const ineligible = await users.update(ap.accessToken, member.id, {
      dateOfBirth: '1980-01-01', // 46 years old — outside JR 18-30 for MEMBER
    });
    await expectAppError(ineligible, {
      status: 400,
      errorCode: 'ERR_MEMBER_AGE_INELIGIBLE',
    });

    const eligible = await users.update(ap.accessToken, member.id, {
      dateOfBirth: '2001-06-15',
    });
    const body = await expectSuccessResponse(eligible, {
      successCode: 'SUCCESS_MEMBER_UPDATED',
    });
    expect(body.data.isJr).toBe(true);
  });

  test('role and app access have their own endpoints', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');
    const member = await createMember(users, ap.accessToken, {
      homeTownId: eda.id,
    });

    for (const payload of [
      { role: 'PC' },
      { isActivePC: true },
      { hasAppAccess: false },
    ]) {
      await expectAppError(
        await users.update(ap.accessToken, member.id, payload),
        { status: 400, errorCode: 'ERR_BAD_REQUEST' },
      );
    }

    const detail = await expectSuccessResponse(
      await users.get(ap.accessToken, member.id),
    );
    expect(detail.data.role).toBe('MEMBER');
    expect(detail.data.account.hasAppAccess).toBe(true);

    const promoted = await expectSuccessResponse(
      await users.updateRole(ap.accessToken, member.id, 'PC'),
      { successCode: 'SUCCESS_MEMBER_UPDATED' },
    );
    expect(promoted.data.role).toBe('PC');
    expect(promoted.data.isActivePC).toBe(true);

    // Frees the place: a town has at most two active PCs.
    await expectSuccessResponse(
      await users.updateRole(ap.accessToken, member.id, 'MEMBER'),
    );
  });

  test('PC can update own-town members but not foreign-town members', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pc = await loginAs(auth, 'pcDla');
    const dla = await requireTownByCode(api, 'DLA');
    const yde = await requireTownByCode(api, 'YDE');

    const dlaMember = await createMember(users, ap.accessToken, {
      homeTownId: dla.id,
    });
    const ydeMember = await createMember(users, ap.accessToken, {
      homeTownId: yde.id,
    });

    const own = await users.update(pc.accessToken, dlaMember.id, {
      fullName: 'Edited By PC',
    });
    await expectSuccessResponse(own, { successCode: 'SUCCESS_MEMBER_UPDATED' });

    const foreign = await users.update(pc.accessToken, ydeMember.id, {
      fullName: 'Should Fail',
    });
    await expectAppError(foreign, { status: 403, errorCode: 'ERR_FORBIDDEN' });

    // MEMBER role cannot update at all.
    const member = await loginAs(auth, 'memberDla');
    const denied = await users.update(member.accessToken, dlaMember.id, {
      fullName: 'Nope',
    });
    await expectAppError(denied, { status: 403, errorCode: 'ERR_FORBIDDEN' });
  });

  test('a PC changing the contact of another PC confirms with their own password', async ({
    api,
    auth,
    users,
    captures,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pc = await loginAs(auth, 'pcDla');
    const dla = await requireTownByCode(api, 'DLA');
    const coPc = await createMember(users, ap.accessToken, {
      homeTownId: dla.id,
      role: 'PC',
    });
    const oldEmail = coPc.email as string;
    const newEmail = `e2e.takeover.${Date.now()}@lrcjrs.test`;

    try {
      // A name change needs no password.
      await expectSuccessResponse(
        await users.update(pc.accessToken, coPc.id, { fullName: 'Co PC' }),
        { successCode: 'SUCCESS_MEMBER_UPDATED' },
      );

      await expectAppError(
        await users.update(pc.accessToken, coPc.id, { email: newEmail }),
        { status: 400, errorCode: 'ERR_AUTH_CURRENT_PASSWORD_REQUIRED' },
      );
      await expectAppError(
        await users.update(pc.accessToken, coPc.id, {
          email: newEmail,
          currentPassword: 'DefinitelyWrong1!',
        }),
        { status: 400, errorCode: 'ERR_AUTH_CURRENT_PASSWORD_INCORRECT' },
      );
      const unchanged = await expectSuccessResponse(
        await users.get(ap.accessToken, coPc.id),
      );
      expect(unchanged.data.email).toBe(oldEmail);

      await captures.clear();
      const changed = await expectSuccessResponse(
        await users.update(pc.accessToken, coPc.id, {
          email: newEmail,
          currentPassword: PRINCIPALS.pcDla.password,
        }),
        { successCode: 'SUCCESS_MEMBER_UPDATED' },
      );
      expect(changed.data.email).toBe(newEmail);

      // The old email and the phone are warned, and the AP is told in the app.
      const warning = await captures.waitForEmail((email) =>
        email.rcptTo.some((to) => to.includes(oldEmail)),
      );
      expect(
        emailTextCandidates(warning).some((text) => text.includes('Co PC')),
      ).toBe(true);
      const phoneDigits = coPc.phoneNumber.replace(/\D/g, '');
      await captures.waitForWhatsAppMessage(
        (message) =>
          message.to.includes(phoneDigits) && message.text.includes('Co PC'),
      );
      await expect
        .poll(
          async () => {
            const inbox = await api.get(apiPath('/notifications'), {
              headers: { Authorization: `Bearer ${ap.accessToken}` },
            });
            const body = await inbox.json();
            const items: Array<{
              bodyKey: string;
              resource?: { entityId?: string };
            }> = body.data?.data ?? body.data?.items ?? body.data ?? [];
            return items.some(
              (item) =>
                item.bodyKey ===
                  'notifications:member.contactChangedByPcBody' &&
                item.resource?.entityId === coPc.id,
            );
          },
          { timeout: 10_000 },
        )
        .toBe(true);

      // The AP changes a PC's contact without a password.
      await expectSuccessResponse(
        await users.update(ap.accessToken, coPc.id, { email: oldEmail }),
      );
    } finally {
      // Frees the place: a town has at most two active PCs.
      await users.updateRole(ap.accessToken, coPc.id, 'MEMBER');
    }
  });

  test('returns 404 for unknown member id', async ({ api, auth, users }) => {
    const ap = await loginAs(auth, 'ap');
    await requireTownByCode(api, 'DLA');
    const response = await users.update(
      ap.accessToken,
      '507f1f77bcf86cd799439011',
      { fullName: 'Ghost' },
    );
    await expectAppError(response, {
      status: 404,
      errorCode: 'ERR_MEMBER_NOT_FOUND',
    });
  });

  test('accepts a multipart avatar upload', async ({ api, auth, users }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');
    const member = await createMember(users, ap.accessToken, {
      homeTownId: eda.id,
    });
    const previousAvatar = member.avatarUrl;

    const response = await users.update(
      ap.accessToken,
      member.id,
      { fullName: member.fullName },
      {
        multipart: {
          avatar: {
            name: 'avatar.png',
            mimeType: 'image/png',
            buffer: TINY_PNG,
          },
        },
      },
    );
    const body = await expectSuccessResponse(response, {
      successCode: 'SUCCESS_MEMBER_UPDATED',
    });
    expect(body.data.avatarUrl).toBeTruthy();
    expect(body.data.avatarUrl).not.toBe(previousAvatar);

    // The image is served from the configured upload folder (UPLOAD_DIR),
    // like the logo the emails show.
    for (const url of [
      new URL(body.data.avatarUrl).pathname,
      '/uploads/branding/logo.png',
    ]) {
      const served = await api.get(url);
      expect(served.status(), url).toBe(200);
    }
  });

  test('rejects invalid update payloads', async ({ api, auth, users }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');
    const member = await createMember(users, ap.accessToken, {
      homeTownId: eda.id,
    });

    for (const payload of [
      { email: 'bad-email' },
      { role: 'SUPERADMIN' },
      { isActivePC: 'maybe' },
      { unknownField: 1 },
    ]) {
      const response = await users.update(ap.accessToken, member.id, payload);
      await expectAppError(response, { status: 400 });
    }
  });
});

test.describe('Users — language preference (PATCH /users/preferences/language)', () => {
  test('any authenticated role can update their own language', async ({
    auth,
    users,
  }) => {
    const member = await loginAs(auth, 'memberDla');

    try {
      const response = await users.updateLanguage(member.accessToken, 'en');
      const body = await expectSuccessResponse(response, {
        successCode: 'SUCCESS_LANGUAGE_PREFERENCE_UPDATED',
      });
      expect(body.data.preferredLanguage).toBe('en');

      // Persisted on the profile.
      const me = await auth.me(member.accessToken);
      const meBody = await expectSuccessResponse(me);
      expect(meBody.data.preferredLanguage).toBe('en');
    } finally {
      await users.updateLanguage(member.accessToken, 'fr');
    }
  });

  test('rejects invalid language values', async ({ auth, users }) => {
    const member = await loginAs(auth, 'memberDla');
    const response = await users.updateLanguage(member.accessToken, 'de');
    await expectAppError(response, { status: 400 });
  });

  test('requires authentication', async ({ api }) => {
    const response = await api.patch('/api/users/preferences/language', {
      data: { language: 'en' },
    });
    await expectAppError(response, { status: 401 });
  });
});
