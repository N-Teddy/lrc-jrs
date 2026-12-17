import {
  bufferFile,
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  requireTownByCode,
  TINY_PNG,
  test,
} from '../../src/fixtures';
import {
  buildIntakePayload,
  createLink,
  jrDob,
  submitIntake,
  tooOldDob,
  tooYoungDob,
  uniquePhone,
} from './helpers';

test.describe('Public intake (/public/registration/:token)', () => {
  test('GET link info returns metadata, towns and validity flags', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const link = await createLink(registrationLinks, ap.accessToken, {
      title: 'E2E Public Info Link',
    });

    const body = await expectSuccessResponse(
      await registrationLinks.publicInfo(link.token),
    );
    const info = body.data;
    expect(info.token).toBe(link.token);
    expect(info.title).toBe('E2E Public Info Link');
    expect(info.town).toMatchObject({ code: expect.any(String) });
    expect(Array.isArray(info.availableTowns)).toBe(true);
    expect(info.availableTowns.length).toBeGreaterThanOrEqual(4);
    expect(info.availableTowns.map((t: any) => t.code)).toEqual(
      expect.arrayContaining(['DLA', 'YDE']),
    );
    expect(info.isExpired).toBe(false);
    expect(info.isActive).toBe(true);
    expect(typeof info.expiresAt).toBe('string');
  });

  test('unknown token → 404 on info and submit', async ({
    registrationLinks,
  }) => {
    await expectAppError(await registrationLinks.publicInfo('no-such-token'), {
      status: 404,
      errorCode: 'ERR_INTAKE_LINK_NOT_FOUND',
    });
    await expectAppError(
      await registrationLinks.publicSubmit('no-such-token', {
        fullName: 'X',
        phoneNumber: uniquePhone(),
        dateOfBirth: jrDob(),
      }),
      { status: 404, errorCode: 'ERR_INTAKE_LINK_NOT_FOUND' },
    );
  });

  test('submit creates a PENDING_REVIEW member and bumps usageCount', async ({
    auth,
    registrationLinks,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const link = await createLink(registrationLinks, ap.accessToken);

    const intake = await submitIntake(registrationLinks, link.token, {
      fullName: 'E2E Intake Happy',
      intakeNote: 'Came via youth group',
      integrationDate: '10-2026',
    });
    expect(intake.success).toBe(true);
    expect(intake.referenceCode).toMatch(/^JRS-[0-9A-F]{6}$/);
    expect(intake.fullName).toBe('E2E Intake Happy');

    // Link usage count incremented.
    const links = await expectSuccessResponse(
      await registrationLinks.list(ap.accessToken),
    );
    const stored = links.data.find((l: any) => l.id === link.id);
    expect(stored.usageCount).toBe(1);

    // Member record: pending review, no app access, linked to the link.
    const member = await expectSuccessResponse(
      await users.get(ap.accessToken, intake.memberId),
    );
    expect(member.data.intakeStatus).toBe('PENDING_REVIEW');
    expect(member.data.registrationLinkId).toBe(link.id);
    expect(member.data.role).toBe('MEMBER');
    expect(member.data.account.hasAppAccess).toBe(false);
    expect(member.data.isJr).toBe(true);
    expect(member.data.intakeNote).toBe('Came via youth group');
    // Sent as a month (MM-YYYY), stored as its first day.
    expect(member.data.integrationDate).toBe('2026-10-01');
    expect(member.data.avatarUrl).toBeTruthy();

    // Appears in pending reviews.
    const pending = await expectSuccessResponse(
      await registrationLinks.pendingReviews(ap.accessToken),
    );
    expect(pending.data.map((m: any) => m.id)).toContain(intake.memberId);
  });

  test('a phone number that is already known gets the usual answer and creates nobody', async ({
    auth,
    registrationLinks,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const link = await createLink(registrationLinks, ap.accessToken);
    const phone = uniquePhone();
    await submitIntake(registrationLinks, link.token, { phoneNumber: phone });
    const pendingIds = async () => {
      const pending = await expectSuccessResponse(
        await registrationLinks.pendingReviews(ap.accessToken),
      );
      return pending.data.map((m: any) => m.id).sort();
    };
    const before = await pendingIds();

    // A refusal would tell anyone with the link whose number is registered.
    // An applicant's own number, then memberDla's.
    for (const phoneNumber of [phone, '+237679000004']) {
      const repeat = await submitIntake(registrationLinks, link.token, {
        phoneNumber,
      });
      expect(repeat.referenceCode).toMatch(/^JRS-[0-9A-F]{6}$/);
      expect(before).not.toContain(repeat.memberId);
      await expectAppError(await users.get(ap.accessToken, repeat.memberId), {
        status: 404,
        errorCode: 'ERR_MEMBER_NOT_FOUND',
      });
    }
    expect(await pendingIds()).toEqual(before);
  });

  test('rejects DOB outside the JR age range', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const link = await createLink(registrationLinks, ap.accessToken);
    for (const dateOfBirth of [tooOldDob(), tooYoungDob()]) {
      await expectAppError(
        await registrationLinks.publicSubmit(link.token, {
          ...buildIntakePayload({ dateOfBirth }),
        }),
        { status: 400, errorCode: 'ERR_MEMBER_AGE_INELIGIBLE' },
      );
    }
  });

  test('validates the intake DTO', async ({ auth, registrationLinks }) => {
    const ap = await loginAs(auth, 'ap');
    const link = await createLink(registrationLinks, ap.accessToken);

    for (const payload of [
      {},
      { fullName: 'X' },
      { ...buildIntakePayload(), email: 'not-an-email' },
      { ...buildIntakePayload(), gender: 'OTHER' },
      { ...buildIntakePayload(), dateOfBirth: '15-05-2004' },
    ]) {
      await expectAppError(
        await registrationLinks.publicSubmit(link.token, payload),
        { status: 400 },
      );
    }
  });

  test('deactivated link: info still 200 but isExpired; submit → 410', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const link = await createLink(registrationLinks, ap.accessToken);
    await expectSuccessResponse(
      await registrationLinks.deactivate(ap.accessToken, link.id),
    );

    const info = await expectSuccessResponse(
      await registrationLinks.publicInfo(link.token),
    );
    expect(info.data.isActive).toBe(false);
    expect(info.data.isExpired).toBe(true);

    await expectAppError(
      await registrationLinks.publicSubmit(link.token, buildIntakePayload()),
      { status: 410, errorCode: 'ERR_INTAKE_LINK_INVALID' },
    );
  });

  test('maxUses quota: first submit ok, second → 410', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const link = await createLink(registrationLinks, ap.accessToken, {
      maxUses: 1,
    });
    await submitIntake(registrationLinks, link.token);
    await expectAppError(
      await registrationLinks.publicSubmit(link.token, buildIntakePayload()),
      { status: 410, errorCode: 'ERR_INTAKE_LINK_USAGE_EXCEEDED' },
    );
  });

  test('expired link: submit → 410 INTAKE_LINK_EXPIRED', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    // expiresAt must be in the future at creation; expire it ~3s later.
    const link = await createLink(registrationLinks, ap.accessToken, {
      expiresAt: new Date(Date.now() + 3_000).toISOString(),
    });
    await new Promise((resolve) => setTimeout(resolve, 3_500));

    const info = await expectSuccessResponse(
      await registrationLinks.publicInfo(link.token),
    );
    expect(info.data.isExpired).toBe(true);

    await expectAppError(
      await registrationLinks.publicSubmit(link.token, buildIntakePayload()),
      { status: 410, errorCode: 'ERR_INTAKE_LINK_EXPIRED' },
    );
  });

  test('homeTownId override: registrant can pick any town; invalid falls back', async ({
    api,
    auth,
    registrationLinks,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const dla = await requireTownByCode(api, 'DLA');
    const yde = await requireTownByCode(api, 'YDE');

    // Link belongs to DLA but the registrant selects YDE.
    const link = await createLink(registrationLinks, ap.accessToken, {
      homeTownId: dla.id,
    });
    const moved = await submitIntake(registrationLinks, link.token, {
      homeTownId: yde.id,
    });
    const movedMember = await expectSuccessResponse(
      await users.get(ap.accessToken, moved.memberId),
    );
    expect(movedMember.data.homeTownId).toBe(yde.id);

    // Bogus town id silently falls back to the link's town (no error).
    const fallback = await submitIntake(registrationLinks, link.token, {
      homeTownId: 'NOPE',
    });
    const fallbackMember = await expectSuccessResponse(
      await users.get(ap.accessToken, fallback.memberId),
    );
    expect(fallbackMember.data.homeTownId).toBe(dla.id);
  });

  test('avatar: file upload and avatarUrl passthrough both work', async ({
    auth,
    registrationLinks,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const link = await createLink(registrationLinks, ap.accessToken);

    const uploaded = await submitIntake(
      registrationLinks,
      link.token,
      { fullName: 'E2E Intake Avatar Upload' },
      { multipart: { avatar: bufferFile('avatar.png', TINY_PNG) } },
    );
    const uploadedMember = await expectSuccessResponse(
      await users.get(ap.accessToken, uploaded.memberId),
    );
    expect(uploadedMember.data.avatarUrl).toBeTruthy();

    const avatarUrl = 'https://cdn.example.com/avatars/e2e.png';
    const passthrough = await submitIntake(registrationLinks, link.token, {
      avatarUrl,
    });
    const passthroughMember = await expectSuccessResponse(
      await users.get(ap.accessToken, passthrough.memberId),
    );
    expect(passthroughMember.data.avatarUrl).toBe(avatarUrl);
  });

  test('customMessage is available from the public info endpoint', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const link = await createLink(registrationLinks, ap.accessToken, {
      customMessage: 'Welcome!',
    });
    const info = await expectSuccessResponse(
      await registrationLinks.publicInfo(link.token),
    );
    expect(info.data.customMessage).toBe('Welcome!');
  });
});
