import {
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  requireTownByCode,
  test,
} from '../../src/fixtures';
import { createLink } from './helpers';

test.describe('Registration links — admin (AP/PC)', () => {
  test('requires authentication on all admin endpoints', async ({
    registrationLinks,
  }) => {
    await expectAppError(await registrationLinks.create(undefined, {}), {
      status: 401,
    });
    await expectAppError(await registrationLinks.list(undefined), {
      status: 401,
    });
    await expectAppError(await registrationLinks.pendingReviews(undefined), {
      status: 401,
    });
    await expectAppError(await registrationLinks.deactivate(undefined, 'x'), {
      status: 401,
    });
    await expectAppError(
      await registrationLinks.review(undefined, 'x', { action: 'APPROVE' }),
      { status: 401 },
    );
  });

  test('rejects MEMBER role on all admin endpoints', async ({
    auth,
    registrationLinks,
  }) => {
    const member = await loginAs(auth, 'memberDla');
    const token = member.accessToken;
    const memberId = String(member.user?.id);
    await expectAppError(await registrationLinks.create(token, {}), {
      status: 403,
      errorCode: 'ERR_FORBIDDEN',
    });
    await expectAppError(await registrationLinks.list(token), {
      status: 403,
      errorCode: 'ERR_FORBIDDEN',
    });
    await expectAppError(await registrationLinks.pendingReviews(token), {
      status: 403,
      errorCode: 'ERR_FORBIDDEN',
    });
    await expectAppError(await registrationLinks.deactivate(token, 'x'), {
      status: 403,
      errorCode: 'ERR_FORBIDDEN',
    });
    await expectAppError(
      await registrationLinks.review(token, memberId, { action: 'APPROVE' }),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );
  });

  test('PC creates a link for own town with auto title and 72h expiry', async ({
    auth,
    registrationLinks,
  }) => {
    const pc = await loginAs(auth, 'pcDla');
    const before = Date.now();
    const link = await createLink(registrationLinks, pc.accessToken);
    const after = Date.now();

    expect(link.token).toMatch(/^[A-Za-z0-9_-]{12}$/);
    expect(link.title).toContain('Intake');
    expect(link.homeTown?.code).toBe('DLA');
    expect(link.isActive).toBe(true);
    expect(link.usageCount).toBe(0);
    expect(link.maxUses ?? null).toBeNull();

    const expiresMs = new Date(link.expiresAt).getTime();
    // Default is REGISTRATION_LINK.DEFAULT_EXPIRATION_HOURS = 72h.
    expect(expiresMs).toBeGreaterThan(before + 71 * 3600_000);
    expect(expiresMs).toBeLessThan(after + 73 * 3600_000);
  });

  test('honors title, expiresInHours, expiresAt and maxUses', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const link = await createLink(registrationLinks, ap.accessToken, {
      title: 'E2E Custom Link Title',
      expiresInHours: 24,
      maxUses: 5,
    });
    expect(link.title).toBe('E2E Custom Link Title');
    expect(link.maxUses).toBe(5);
    const expiresMs = new Date(link.expiresAt).getTime();
    expect(expiresMs).toBeLessThan(Date.now() + 25 * 3600_000);
    expect(expiresMs).toBeGreaterThan(Date.now() + 23 * 3600_000);

    const explicit = new Date(Date.now() + 48 * 3600_000).toISOString();
    const link2 = await createLink(registrationLinks, ap.accessToken, {
      expiresAt: explicit,
    });
    expect(new Date(link2.expiresAt).toISOString()).toBe(
      new Date(explicit).toISOString(),
    );
  });

  test('rejects invalid expiration and maxUses values', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const past = new Date(Date.now() - 60_000).toISOString();
    await expectAppError(
      await registrationLinks.create(ap.accessToken, { expiresAt: past }),
      { status: 400, errorCode: 'ERR_INTAKE_EXPIRATION_INVALID' },
    );
    for (const expiresInHours of [0, 2161, 'abc']) {
      await expectAppError(
        await registrationLinks.create(ap.accessToken, { expiresInHours }),
        { status: 400 },
      );
    }
    for (const maxUses of [0, -1, 'x']) {
      await expectAppError(
        await registrationLinks.create(ap.accessToken, { maxUses }),
        { status: 400 },
      );
    }
    await expectAppError(
      await registrationLinks.create(ap.accessToken, {
        expiresAt: 'not-a-date',
      }),
      { status: 400 },
    );
  });

  test('customMessage is accepted but silently dropped (bug)', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const link = await createLink(registrationLinks, ap.accessToken, {
      customMessage: 'Welcome to the intake!',
    });
    // BUG: createLink() hardcodes customMessage: undefined — the DTO field
    // is never persisted.
    expect(link.customMessage ?? null).toBeNull();
  });

  test('town targeting: AP any town, PC own town only', async ({
    api,
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcDla = await loginAs(auth, 'pcDla');
    const yde = await requireTownByCode(api, 'YDE');

    const ydeLink = await createLink(registrationLinks, ap.accessToken, {
      homeTownId: yde.id,
    });
    expect(ydeLink.homeTownId).toBe(yde.id);
    expect(ydeLink.homeTown?.code).toBe('YDE');

    // Unknown town → guard canonicalize → 404 for every role.
    await expectAppError(
      await registrationLinks.create(ap.accessToken, {
        homeTownId: 'NOPE',
      }),
      { status: 404, errorCode: 'ERR_TOWN_NOT_FOUND' },
    );
    await expectAppError(
      await registrationLinks.create(pcDla.accessToken, {
        homeTownId: 'YDE',
      }),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );
    await expectAppError(
      await registrationLinks.create(pcDla.accessToken, {
        homeTownId: 'NOPE',
      }),
      { status: 404, errorCode: 'ERR_TOWN_NOT_FOUND' },
    );

    // PC passing own town code explicitly works; omitting it defaults to own.
    const ownLink = await createLink(registrationLinks, pcDla.accessToken, {
      homeTownId: 'DLA',
    });
    expect(ownLink.homeTown?.code).toBe('DLA');

    const pcYde = await loginAs(auth, 'pcYde');
    const ydePcLink = await createLink(registrationLinks, pcYde.accessToken);
    expect(ydePcLink.homeTown?.code).toBe('YDE');
  });

  test('GET list returns links sorted newest-first with populated town', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const link = await createLink(registrationLinks, ap.accessToken, {
      title: `E2E List ${Date.now().toString(36)}`,
    });

    const body = await expectSuccessResponse(
      await registrationLinks.list(ap.accessToken),
    );
    expect(Array.isArray(body.data)).toBe(true);
    const found = body.data.find((l: any) => l.id === link.id);
    expect(found).toBeDefined();
    expect(found.homeTown).toMatchObject({ code: expect.any(String) });
    expect(typeof found.createdBy).toBe('string');
    // Newest first.
    const idx = body.data.findIndex((l: any) => l.id === link.id);
    expect(idx).toBeLessThanOrEqual(2);
  });

  test('list scoping: AP filters by townId; townId=all → 404; PC ignores townId', async ({
    api,
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcDla = await loginAs(auth, 'pcDla');
    const yde = await requireTownByCode(api, 'YDE');
    const dla = await requireTownByCode(api, 'DLA');
    const marker = `E2E Scope ${Date.now().toString(36)}`;

    await createLink(registrationLinks, ap.accessToken, {
      title: `${marker} YDE`,
      homeTownId: yde.id,
    });
    await createLink(registrationLinks, ap.accessToken, {
      title: `${marker} DLA`,
      homeTownId: dla.id,
    });

    const ydeOnly = await expectSuccessResponse(
      await registrationLinks.list(ap.accessToken, { townId: 'YDE' }),
    );
    const ydeTitles = ydeOnly.data.map((l: any) => l.title);
    expect(ydeTitles).toContain(`${marker} YDE`);
    expect(ydeTitles).not.toContain(`${marker} DLA`);

    // 'all'/'national' are handled in the service but the guard
    // canonicalizes query.townId first → 404 (same dead-branch bug as /users).
    await expectAppError(
      await registrationLinks.list(ap.accessToken, { townId: 'all' }),
      { status: 404, errorCode: 'ERR_TOWN_NOT_FOUND' },
    );

    // QUIRK: for non-AP the service ignores the townId param entirely and
    // always scopes to the caller's home town — even though the guard allows
    // PC cross-town reads.
    const pcYdeView = await expectSuccessResponse(
      await registrationLinks.list(pcDla.accessToken, { townId: 'YDE' }),
    );
    for (const link of pcYdeView.data) {
      expect(link.homeTownId).toBe(dla.id);
    }
    const pcTitles = pcYdeView.data.map((l: any) => l.title);
    expect(pcTitles).not.toContain(`${marker} YDE`);
  });

  test('deactivate flips isActive and is idempotent', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const link = await createLink(registrationLinks, ap.accessToken);

    const body = await expectSuccessResponse(
      await registrationLinks.deactivate(ap.accessToken, link.id),
      { successCode: 'SUCCESS_INTAKE_LINK_DEACTIVATED' },
    );
    expect(body.data.success).toBe(true);

    const list = await expectSuccessResponse(
      await registrationLinks.list(ap.accessToken),
    );
    const stored = list.data.find((l: any) => l.id === link.id);
    expect(stored.isActive).toBe(false);

    // Deactivating again still succeeds (no state check).
    await expectSuccessResponse(
      await registrationLinks.deactivate(ap.accessToken, link.id),
      { successCode: 'SUCCESS_INTAKE_LINK_DEACTIVATED' },
    );
  });

  test('deactivate scope and error cases', async ({
    api,
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcYde = await loginAs(auth, 'pcYde');
    const yde = await requireTownByCode(api, 'YDE');
    const dla = await requireTownByCode(api, 'DLA');

    const ydeLink = await createLink(registrationLinks, ap.accessToken, {
      homeTownId: yde.id,
    });
    const dlaLink = await createLink(registrationLinks, ap.accessToken, {
      homeTownId: dla.id,
    });

    // PC can only deactivate links of their own town.
    await expectAppError(
      await registrationLinks.deactivate(pcYde.accessToken, dlaLink.id),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );
    const pcDlaSession = await loginAs(auth, 'pcDla');
    await expectAppError(
      await registrationLinks.deactivate(pcDlaSession.accessToken, ydeLink.id),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );
    // Own-town link deactivates fine.
    await expectSuccessResponse(
      await registrationLinks.deactivate(pcYde.accessToken, ydeLink.id),
      { successCode: 'SUCCESS_INTAKE_LINK_DEACTIVATED' },
    );

    await expectAppError(
      await registrationLinks.deactivate(
        ap.accessToken,
        '507f1f77bcf86cd799439011',
      ),
      { status: 404, errorCode: 'ERR_INTAKE_LINK_NOT_FOUND' },
    );
    // BUG: malformed id → guard resource resolver CastError → 500.
    await expectAppError(
      await registrationLinks.deactivate(ap.accessToken, 'bad-id'),
      { status: 500, errorCode: 'ERR_INTERNAL_SERVER' },
    );
  });
});
