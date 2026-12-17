import {
  buildMemberPayload,
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  PRINCIPALS,
  requireTownByCode,
  test,
} from '../../src/fixtures';
import {
  type CreatedMember,
  createMember,
  extractTempPassword,
  extractTempPasswordFromEmail,
} from './helpers';

test.describe('Users — create member (POST /users)', () => {
  test('AP creates a member with app access and receives temp credentials', async ({
    api,
    auth,
    captures,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    await requireTownByCode(api, 'DLA');
    const payload = buildMemberPayload({
      fullName: 'E2E Created Member',
      homeTownId: 'DLA',
      gender: 'FEMALE',
    });

    const response = await users.create(ap.accessToken, payload);
    const body = await expectSuccessResponse(response, {
      status: 201,
      successCode: 'SUCCESS_MEMBER_CREATED',
    });
    const member = body.data as CreatedMember;

    expect(member.id).toBeTruthy();
    expect(member.role).toBe('MEMBER');
    expect(member.isActivePC).toBe(false);
    expect(member.isJr).toBe(true);
    expect(member.homeTown).toMatchObject({ code: 'DLA' });
    expect(member.account.hasAppAccess).toBe(true);
    expect(member.isWhatsappVerified).toBe(true); // mock contact check: exists=true
    expect(typeof member.avatarUrl).toBe('string');
    expect(member.avatarUrl).toContain('avatars');

    // Credentials are dispatched on both channels with a usable temp password.
    const phoneDigits = String(payload.phoneNumber).replace(/\D/g, '');
    const wa = await captures.waitForWhatsAppMessage((m) =>
      m.to.includes(phoneDigits),
    );
    const tempPassword = extractTempPassword(wa.text);
    expect(tempPassword).toMatch(/^JRS-[A-Za-z0-9!@#$%&*]{10}$/);

    const email = await captures.waitForEmail((e) =>
      e.rcptTo.some((r) => r.includes(String(payload.email))),
    );
    expect(extractTempPasswordFromEmail(email)).toBe(tempPassword);

    // The temp password logs in through the setup flow.
    const tempLogin = await auth.login(phoneDigits, tempPassword);
    expect(tempLogin.status).toBe(200);
    expect(tempLogin.body.successCode).toBe(
      'SUCCESS_AUTH_TEMP_PASSWORD_VERIFIED',
    );
    expect(tempLogin.data.requiresPasswordChange).toBe(true);
    expect(tempLogin.data.setupToken).toBeTruthy();
  });

  test('refuses to choose app access at creation: every new member gets it', async ({
    auth,
    captures,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const payload = buildMemberPayload({ homeTownId: 'DLA' });

    // Access is changed later, through PATCH /users/:id/access.
    const response = await users.create(ap.accessToken, {
      ...payload,
      hasAppAccess: false,
    });
    await expectAppError(response, {
      status: 400,
      errorCode: 'ERR_BAD_REQUEST',
    });

    // Give async dispatch a moment, then assert nothing was sent.
    await new Promise((resolve) => setTimeout(resolve, 800));
    const all = await captures.getCaptures();
    expect(all.whatsapp).toHaveLength(0);
    expect(all.emails).toHaveLength(0);
  });

  test('creates a PC member and increments the town PC count', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');

    const member = await createMember(users, ap.accessToken, {
      role: 'PC',
      homeTownId: eda.id,
    });
    expect(member.role).toBe('PC');
    expect(member.isActivePC).toBe(true);

    // The town's activePcCount reflects the new PC (visible via stats).
    const stats = await expectSuccessResponse(
      await users.stats(ap.accessToken, { townId: 'EDA' }),
    );
    expect(stats.data.activePcCount).toBe(1);
    expect(stats.data.totalMembers).toBe(1);
  });

  test('enforces the max-2 active PC quota per town', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const baf = await requireTownByCode(api, 'BAF');

    // BAF starts empty: two PCs fit, the third is rejected.
    await createMember(users, ap.accessToken, {
      role: 'PC',
      homeTownId: baf.id,
    });
    await createMember(users, ap.accessToken, {
      role: 'PC',
      homeTownId: baf.id,
    });

    const third = await users.create(
      ap.accessToken,
      buildMemberPayload({ role: 'PC', homeTownId: baf.id }),
    );
    await expectAppError(third, { status: 400, errorCode: 'ERR_BAD_REQUEST' });
  });

  test('rejects duplicate phone and email with 409', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const dla = await requireTownByCode(api, 'DLA');

    const dupPhone = await users.create(
      ap.accessToken,
      buildMemberPayload({
        phoneNumber: '+237679000004', // memberDla's number
        homeTownId: dla.id,
      }),
    );
    await expectAppError(dupPhone, {
      status: 409,
      errorCode: 'ERR_MEMBER_ALREADY_EXISTS',
    });

    const dupEmail = await users.create(
      ap.accessToken,
      buildMemberPayload({
        email: PRINCIPALS.memberDla.identifier,
        homeTownId: dla.id,
      }),
    );
    await expectAppError(dupEmail, {
      status: 409,
      errorCode: 'ERR_MEMBER_ALREADY_EXISTS',
    });
  });

  test('enforces JR age eligibility', async ({ api, auth, users }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');

    // New people always start as MEMBER and must be 18-30.
    const tooOld = await users.create(
      ap.accessToken,
      buildMemberPayload({
        dateOfBirth: '1985-01-01',
        homeTownId: eda.id,
      }),
    );
    await expectAppError(tooOld, {
      status: 400,
      errorCode: 'ERR_MEMBER_AGE_INELIGIBLE',
    });

    // Too young as well.
    const tooYoung = await users.create(
      ap.accessToken,
      buildMemberPayload({
        dateOfBirth: '2015-01-01',
        homeTownId: eda.id,
      }),
    );
    await expectAppError(tooYoung, {
      status: 400,
      errorCode: 'ERR_MEMBER_AGE_INELIGIBLE',
    });

    // The role can't be chosen here either: PATCH /users/:id/role does that.
    const withRole = await users.create(
      ap.accessToken,
      buildMemberPayload({ role: 'AP', homeTownId: eda.id }),
    );
    await expectAppError(withRole, {
      status: 400,
      errorCode: 'ERR_BAD_REQUEST',
    });
  });

  test('rejects unknown town and accepts ObjectId townId', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');

    const unknown = await users.create(
      ap.accessToken,
      buildMemberPayload({ homeTownId: 'NOPE' }),
    );
    await expectAppError(unknown, {
      status: 404,
      errorCode: 'ERR_TOWN_NOT_FOUND',
    });

    const member = await createMember(users, ap.accessToken, {
      homeTownId: eda.id,
    });
    expect(member.homeTown).toMatchObject({ code: 'EDA' });
  });

  test('uses x-town-id header when homeTownId is absent', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    await requireTownByCode(api, 'BAF');

    const member = await createMember(
      users,
      ap.accessToken,
      {}, // no homeTownId in the payload
      { headers: { 'x-town-id': 'BAF' } },
    );
    expect(member.homeTown).toMatchObject({ code: 'BAF' });
  });

  test('falls back to the creator home town when no town is given', async ({
    auth,
    users,
  }) => {
    const pc = await loginAs(auth, 'pcYde');
    const member = await createMember(users, pc.accessToken, {});
    expect(member.homeTown).toMatchObject({ code: 'YDE' });
  });

  test('PC can create in own town but not in another town', async ({
    api,
    auth,
    users,
  }) => {
    const pc = await loginAs(auth, 'pcDla');
    const dla = await requireTownByCode(api, 'DLA');
    const yde = await requireTownByCode(api, 'YDE');

    const own = await createMember(users, pc.accessToken, {
      homeTownId: dla.id,
    });
    expect(own.homeTown).toMatchObject({ code: 'DLA' });

    const foreign = await users.create(
      pc.accessToken,
      buildMemberPayload({ homeTownId: yde.id }),
    );
    await expectAppError(foreign, { status: 403, errorCode: 'ERR_FORBIDDEN' });
  });

  test('MEMBER cannot create members', async ({ auth, users }) => {
    const member = await loginAs(auth, 'memberDla');
    const response = await users.create(
      member.accessToken,
      buildMemberPayload(),
    );
    await expectAppError(response, { status: 403, errorCode: 'ERR_FORBIDDEN' });
  });

  test('rejects invalid payloads', async ({ api, auth, users }) => {
    const ap = await loginAs(auth, 'ap');
    const dla = await requireTownByCode(api, 'DLA');

    const cases: Array<Record<string, unknown>> = [
      { phoneNumber: '123' }, // missing fullName/dateOfBirth too
      { ...buildMemberPayload({ homeTownId: dla.id }), email: 'not-an-email' },
      { ...buildMemberPayload({ homeTownId: dla.id }), role: 'SUPERADMIN' },
      { ...buildMemberPayload({ homeTownId: dla.id }), gender: 'OTHER' },
      {
        ...buildMemberPayload({ homeTownId: dla.id }),
        preferredLanguage: 'de',
      },
      {
        ...buildMemberPayload({ homeTownId: dla.id }),
        dateOfBirth: 'not-a-date',
      },
      { ...buildMemberPayload({ homeTownId: dla.id }), unknownField: 'x' },
    ];

    for (const payload of cases) {
      const response = await users.create(ap.accessToken, payload);
      await expectAppError(response, { status: 400 });
    }
  });

  test('a Cameroonian number starts with 6 or 2; a wrong local number is never kept as foreign', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const dla = await requireTownByCode(api, 'DLA');
    const eight = () =>
      String(10_000_000 + Math.floor(Math.random() * 89_999_999));

    for (const phoneNumber of [
      eight(), // 8 local digits
      `5${eight()}`, // 9 digits, wrong first digit
      `+2375${eight()}`,
      `2371${eight()}`,
    ]) {
      await expectAppError(
        await users.create(
          ap.accessToken,
          buildMemberPayload({ homeTownId: dla.id, phoneNumber }),
        ),
        { status: 400, errorCode: 'ERR_PHONE_INVALID' },
      );
    }

    const local = `2${eight()}`; // a landline
    const landline = await createMember(users, ap.accessToken, {
      homeTownId: dla.id,
      phoneNumber: local,
    });
    expect(landline.phoneNumber).toBe(`237${local}`);

    // A foreign number written with + or 00 is kept as it is.
    const foreign = `336${eight()}`;
    const abroad = await createMember(users, ap.accessToken, {
      homeTownId: dla.id,
      phoneNumber: `00${foreign}`,
    });
    expect(abroad.phoneNumber).toBe(foreign);
  });

  test('accepts avatarUrl and multipart avatar upload', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');

    const withUrl = await createMember(users, ap.accessToken, {
      avatarUrl: 'https://e2e.local/custom-avatar.png',
      homeTownId: eda.id,
    });
    expect(withUrl.avatarUrl).toBe('https://e2e.local/custom-avatar.png');

    const { TINY_PNG } = await import('../../src/platform/multipart');
    const uploadPayload = buildMemberPayload({ homeTownId: eda.id });
    const withFile = await users.create(ap.accessToken, uploadPayload, {
      multipart: {
        avatar: {
          name: 'avatar.png',
          mimeType: 'image/png',
          buffer: TINY_PNG,
        },
      },
    });
    const fileBody = await expectSuccessResponse(withFile, {
      status: 201,
      successCode: 'SUCCESS_MEMBER_CREATED',
    });
    expect(fileBody.data.avatarUrl).toBeTruthy();
    expect(fileBody.data.avatarUrl).not.toBe(withUrl.avatarUrl);
  });
});
