import {
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  requireTownByCode,
  test,
} from '../../src/fixtures';
import type { RegistrationLinksClient } from '../../src/platform/registration-links';
import { createLink, jrDob, submitIntake, uniquePhone } from './helpers';

interface PendingSetup {
  link: { id: string; token: string };
  intake: { memberId: string; fullName: string };
  phoneDigits: string;
}

/** Creates a DLA link and submits one intake through the public endpoint. */
async function setupPendingIntake(
  registrationLinks: RegistrationLinksClient,
  token: string,
  townId?: string,
): Promise<PendingSetup> {
  const link = await createLink(registrationLinks, token, {
    ...(townId ? { homeTownId: townId } : {}),
  });
  const phoneNumber = uniquePhone();
  const intake = await submitIntake(registrationLinks, link.token, {
    fullName: `E2E Review ${Date.now().toString(36)}`,
    phoneNumber,
  });
  return {
    link,
    intake,
    phoneDigits: phoneNumber.replace(/\D/g, ''),
  };
}

test.describe('Intake review (PATCH /registration-links/review/:memberId)', () => {
  test('pending-reviews lists submitted members scoped per town', async ({
    api,
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcDla = await loginAs(auth, 'pcDla');
    const pcYde = await loginAs(auth, 'pcYde');
    const memberDla = await loginAs(auth, 'memberDla');
    const yde = await requireTownByCode(api, 'YDE');

    const dlaIntake = await setupPendingIntake(
      registrationLinks,
      ap.accessToken,
    );
    const ydeIntake = await setupPendingIntake(
      registrationLinks,
      ap.accessToken,
      yde.id,
    );

    const apList = await expectSuccessResponse(
      await registrationLinks.pendingReviews(ap.accessToken),
    );
    const apIds = apList.data.map((m: any) => m.id);
    expect(apIds).toContain(dlaIntake.intake.memberId);
    expect(apIds).toContain(ydeIntake.intake.memberId);

    const dlaList = await expectSuccessResponse(
      await registrationLinks.pendingReviews(pcDla.accessToken),
    );
    const dlaIds = dlaList.data.map((m: any) => m.id);
    expect(dlaIds).toContain(dlaIntake.intake.memberId);
    expect(dlaIds).not.toContain(ydeIntake.intake.memberId);

    const ydeList = await expectSuccessResponse(
      await registrationLinks.pendingReviews(pcYde.accessToken),
    );
    const ydeIds = ydeList.data.map((m: any) => m.id);
    expect(ydeIds).toContain(ydeIntake.intake.memberId);
    expect(ydeIds).not.toContain(dlaIntake.intake.memberId);

    // A member with app access sees them too, for the towns they can read.
    const memberList = await expectSuccessResponse(
      await registrationLinks.pendingReviews(memberDla.accessToken),
    );
    const memberSees = memberList.data.map((m: any) => m.id);
    expect(memberSees).toContain(dlaIntake.intake.memberId);
    expect(memberSees).not.toContain(ydeIntake.intake.memberId);
    await expectAppError(await registrationLinks.pendingReviews(undefined), {
      status: 401,
    });
  });

  test('approve marks the intake APPROVED', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const { intake } = await setupPendingIntake(
      registrationLinks,
      ap.accessToken,
    );

    const body = await expectSuccessResponse(
      await registrationLinks.review(ap.accessToken, intake.memberId, {
        action: 'APPROVE',
      }),
      { successCode: 'SUCCESS_INTAKE_APPROVED' },
    );
    expect(body.data.success).toBe(true);
    expect(body.data.member.intakeStatus).toBe('APPROVED');
    expect(body.data.member.id).toBe(intake.memberId);
  });

  test('approve applies field edits, notes and grantAppAccess', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const { intake } = await setupPendingIntake(
      registrationLinks,
      ap.accessToken,
    );
    const newPhone = uniquePhone();

    const body = await expectSuccessResponse(
      await registrationLinks.review(ap.accessToken, intake.memberId, {
        action: 'APPROVE',
        fullName: 'E2E Reviewed Name',
        phoneNumber: newPhone,
        email: 'e2e.reviewed@lrcjrs.test',
        gender: 'FEMALE',
        dateOfBirth: jrDob(),
        grantAppAccess: true,
        notes: 'Verified with the community',
      }),
      { successCode: 'SUCCESS_INTAKE_APPROVED' },
    );
    const member = body.data.member;
    expect(member.fullName).toBe('E2E Reviewed Name');
    expect(member.phoneNumber).toBe(newPhone.replace(/\D/g, ''));
    expect(member.email).toBe('e2e.reviewed@lrcjrs.test');
    expect(member.gender).toBe('FEMALE');
    expect(member.account.hasAppAccess).toBe(true);
    expect(member.intakeNote).toContain('Verified with the community');
    expect(member.intakeStatus).toBe('APPROVED');
  });

  test('approve without grantAppAccess keeps app access off', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const { intake } = await setupPendingIntake(
      registrationLinks,
      ap.accessToken,
    );
    const body = await expectSuccessResponse(
      await registrationLinks.review(ap.accessToken, intake.memberId, {
        action: 'APPROVE',
      }),
      { successCode: 'SUCCESS_INTAKE_APPROVED' },
    );
    expect(body.data.member.account.hasAppAccess).toBe(false);
  });

  test('approve rejects conflicting phone/email with 409', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    // Phone conflict: seeded member phone.
    const phoneClash = await setupPendingIntake(
      registrationLinks,
      ap.accessToken,
    );
    await expectAppError(
      await registrationLinks.review(
        ap.accessToken,
        phoneClash.intake.memberId,
        { action: 'APPROVE', phoneNumber: '+237679000004' },
      ),
      { status: 409, errorCode: 'ERR_MEMBER_ALREADY_EXISTS' },
    );

    // Email conflict: seeded member email.
    const emailClash = await setupPendingIntake(
      registrationLinks,
      ap.accessToken,
    );
    await expectAppError(
      await registrationLinks.review(
        ap.accessToken,
        emailClash.intake.memberId,
        { action: 'APPROVE', email: 'e2e.member.dla@lrcjrs.test' },
      ),
      { status: 409, errorCode: 'ERR_MEMBER_ALREADY_EXISTS' },
    );
  });

  test('approve town change: AP any town, PC forbidden', async ({
    api,
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcDla = await loginAs(auth, 'pcDla');
    const dla = await requireTownByCode(api, 'DLA');
    const yde = await requireTownByCode(api, 'YDE');

    // AP can reassign the member to another town on approval.
    const moved = await setupPendingIntake(registrationLinks, ap.accessToken);
    const movedBody = await expectSuccessResponse(
      await registrationLinks.review(ap.accessToken, moved.intake.memberId, {
        action: 'APPROVE',
        homeTownId: yde.id,
      }),
      { successCode: 'SUCCESS_INTAKE_APPROVED' },
    );
    expect(movedBody.data.member.homeTownId).toBe(yde.id);

    // PC approving with a different town → 403.
    const pcIntake = await setupPendingIntake(
      registrationLinks,
      pcDla.accessToken,
    );
    await expectAppError(
      await registrationLinks.review(
        pcDla.accessToken,
        pcIntake.intake.memberId,
        { action: 'APPROVE', homeTownId: yde.id },
      ),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );

    // PC approving while keeping the same town → ok.
    const sameTown = await setupPendingIntake(
      registrationLinks,
      pcDla.accessToken,
    );
    await expectSuccessResponse(
      await registrationLinks.review(
        pcDla.accessToken,
        sameTown.intake.memberId,
        { action: 'APPROVE', homeTownId: dla.id },
      ),
      { successCode: 'SUCCESS_INTAKE_APPROVED' },
    );
  });

  test('approved member still cannot log in — no credentials are issued', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const { intake, phoneDigits } = await setupPendingIntake(
      registrationLinks,
      ap.accessToken,
    );
    // Grant app access explicitly.
    await expectSuccessResponse(
      await registrationLinks.review(ap.accessToken, intake.memberId, {
        action: 'APPROVE',
        grantAppAccess: true,
      }),
      { successCode: 'SUCCESS_INTAKE_APPROVED' },
    );

    // GAP: the intake flow never generates a password/temp credentials, so
    // even an approved member with app access cannot authenticate.
    const result = await auth.login(`+${phoneDigits}`, 'anything123');
    expect(result.status).toBe(401);
  });

  test('reject marks REJECTED, stores reason and notifies via WhatsApp', async ({
    auth,
    captures,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const { intake, phoneDigits } = await setupPendingIntake(
      registrationLinks,
      ap.accessToken,
    );

    const body = await expectSuccessResponse(
      await registrationLinks.review(ap.accessToken, intake.memberId, {
        action: 'REJECT',
        notes: 'Incomplete documents',
      }),
      { successCode: 'SUCCESS_INTAKE_REJECTED' },
    );
    expect(body.data.success).toBe(true);
    expect(body.data.member.intakeStatus).toBe('REJECTED');
    expect(body.data.member.intakeNote).toContain('Rejection Reason');
    expect(body.data.member.intakeNote).toContain('Incomplete documents');

    // Applicant has no app account → notified directly on WhatsApp.
    const wa = await captures.waitForWhatsAppMessage(
      (m) => m.to.includes(phoneDigits) && m.text.includes('demande'),
    );
    expect(wa.text).toContain(intake.fullName);
  });

  test('re-reviewing a decided intake → 400 INTAKE_INVALID_STATUS', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const { intake } = await setupPendingIntake(
      registrationLinks,
      ap.accessToken,
    );
    await expectSuccessResponse(
      await registrationLinks.review(ap.accessToken, intake.memberId, {
        action: 'REJECT',
      }),
      { successCode: 'SUCCESS_INTAKE_REJECTED' },
    );
    await expectAppError(
      await registrationLinks.review(ap.accessToken, intake.memberId, {
        action: 'APPROVE',
      }),
      { status: 400, errorCode: 'ERR_INTAKE_INVALID_STATUS' },
    );
  });

  test('reviewing a non-intake member → 400 INTAKE_INVALID_STATUS', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const member = await loginAs(auth, 'memberDla');
    await expectAppError(
      await registrationLinks.review(ap.accessToken, String(member.user?.id), {
        action: 'APPROVE',
      }),
      { status: 400, errorCode: 'ERR_INTAKE_INVALID_STATUS' },
    );
  });

  test('unknown member → 404; malformed id → 400', async ({
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    await expectAppError(
      await registrationLinks.review(
        ap.accessToken,
        '507f1f77bcf86cd799439011',
        { action: 'APPROVE' },
      ),
      { status: 404, errorCode: 'ERR_MEMBER_NOT_FOUND' },
    );
    await expectAppError(
      await registrationLinks.review(ap.accessToken, 'bad-id', {
        action: 'APPROVE',
      }),
      { status: 400, errorCode: 'ERR_MEMBER_INVALID_ID' },
    );
  });

  test('PC cannot review intakes outside own town; MEMBER forbidden', async ({
    api,
    auth,
    registrationLinks,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcYde = await loginAs(auth, 'pcYde');
    const memberDla = await loginAs(auth, 'memberDla');
    const yde = await requireTownByCode(api, 'YDE');

    // DLA intake reviewed by YDE PC → 403 (resource resolves member's town).
    const dlaIntake = await setupPendingIntake(
      registrationLinks,
      ap.accessToken,
    );
    await expectAppError(
      await registrationLinks.review(
        pcYde.accessToken,
        dlaIntake.intake.memberId,
        { action: 'REJECT' },
      ),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );

    // MEMBER actor → 403.
    await expectAppError(
      await registrationLinks.review(
        memberDla.accessToken,
        dlaIntake.intake.memberId,
        { action: 'APPROVE' },
      ),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );

    // Sanity: the YDE intake itself is reviewable by pcYde.
    const ydeIntake = await setupPendingIntake(
      registrationLinks,
      ap.accessToken,
      yde.id,
    );
    await expectSuccessResponse(
      await registrationLinks.review(
        pcYde.accessToken,
        ydeIntake.intake.memberId,
        { action: 'REJECT' },
      ),
      { successCode: 'SUCCESS_INTAKE_REJECTED' },
    );
  });

  test('invalid review payload → 400', async ({ auth, registrationLinks }) => {
    const ap = await loginAs(auth, 'ap');
    const { intake } = await setupPendingIntake(
      registrationLinks,
      ap.accessToken,
    );
    await expectAppError(
      await registrationLinks.review(ap.accessToken, intake.memberId, {}),
      { status: 400 },
    );
    await expectAppError(
      await registrationLinks.review(ap.accessToken, intake.memberId, {
        action: 'MAYBE',
      }),
      { status: 400 },
    );
    // Bad email on approve → 400 before any state change.
    await expectAppError(
      await registrationLinks.review(ap.accessToken, intake.memberId, {
        action: 'APPROVE',
        email: 'not-an-email',
      }),
      { status: 400 },
    );
  });
});
