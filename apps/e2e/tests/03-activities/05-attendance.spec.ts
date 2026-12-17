import {
  buildGuestAttendanceEntry,
  buildMemberAttendanceEntry,
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  test,
} from '../../src/fixtures';
import { createMember } from '../02-users/helpers';
import {
  cleanupAllActivities,
  createActivity,
  inProgressDates,
  scheduledDates,
} from './helpers';

// The server rejects overlapping activity windows per town — remove all
// test-created activities after each test so later creates never collide.
test.afterEach(async ({ auth, activities }) => {
  await cleanupAllActivities(auth, activities);
});

test.describe('Activities — attendance', () => {
  test('rejects recording before the activity starts', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const activity = await createActivity(activities, ap.accessToken, 'EDA', {
      title: 'E2E Attendance Future',
      ...scheduledDates(5),
    });
    await expectAppError(
      await activities.recordAttendance(ap.accessToken, activity.id, {
        attendees: [],
      }),
      { status: 400, errorCode: 'ERR_ATTENDANCE_NOT_STARTED' },
    );
  });

  test('records members and guests, replaces roster, and summarizes PRESENT only', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const memberDla = await loginAs(auth, 'memberDla');
    const memberId = (memberDla.user as { id: string }).id;
    const pcDla = await loginAs(auth, 'pcDla');
    const pcId = (pcDla.user as { id: string }).id;

    // DLA-hosted so both AP and PC(DLA) may record against it.
    const activity = await createActivity(activities, ap.accessToken, 'DLA', {
      title: 'E2E Attendance Record',
      ...inProgressDates(),
    });

    const checkIn = '2026-09-16T10:15:00.000Z';
    const first = await expectSuccessResponse(
      await activities.recordAttendance(ap.accessToken, activity.id, {
        attendees: [
          {
            ...buildMemberAttendanceEntry(memberId, 'PRESENT'),
            checkInTime: checkIn,
          },
          buildMemberAttendanceEntry(pcId, 'ABSENT'),
          buildGuestAttendanceEntry('E2E Guest One', 'PRESENT', {
            phoneNumber: '+237600000001',
          }),
        ],
      }),
      { successCode: 'SUCCESS_ATTENDANCE_RECORDED' },
    );

    expect(first.data.summary).toEqual({
      totalPresent: 2,
      membersPresent: 1,
      guestsPresent: 1,
    });
    expect(first.data.attendees).toHaveLength(3);
    const memberEntry = first.data.attendees.find(
      (a: any) => a.attendeeType === 'MEMBER' && a.member?.id === memberId,
    );
    expect(memberEntry.member.fullName).toBeTruthy();
    expect(memberEntry.checkInTime).toBe(checkIn);
    const guestEntry = first.data.attendees.find(
      (a: any) => a.attendeeType === 'GUEST',
    );
    expect(guestEntry.guestInfo.fullName).toBe('E2E Guest One');
    expect(guestEntry.guestInfo.phoneNumber).toBe('+237600000001');

    // Second record REPLACES the roster entirely (not a merge).
    const second = await expectSuccessResponse(
      await activities.recordAttendance(pcDla.accessToken, activity.id, {
        attendees: [buildGuestAttendanceEntry('E2E Solo Guest')],
      }),
      { successCode: 'SUCCESS_ATTENDANCE_RECORDED' },
    );
    expect(second.data.attendees).toHaveLength(1);
    expect(second.data.summary.totalPresent).toBe(1);
    expect(second.data.summary.guestsPresent).toBe(1);
    expect(second.data.summary.membersPresent).toBe(0);

    // GET roster reflects the same state.
    const roster = await expectSuccessResponse(
      await activities.getAttendance(ap.accessToken, activity.id),
    );
    expect(roster.data.attendees).toHaveLength(1);
    expect(roster.data.isLocked).toBe(false);
    expect(roster.data.activity.id).toBe(activity.id);
  });

  test('returns an empty roster shape when nothing was recorded', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const activity = await createActivity(activities, ap.accessToken, 'EDA', {
      title: 'E2E Attendance Empty',
      ...inProgressDates(),
    });
    const roster = await expectSuccessResponse(
      await activities.getAttendance(ap.accessToken, activity.id),
    );
    expect(roster.data.attendees).toEqual([]);
    expect(roster.data.summary).toEqual({
      totalPresent: 0,
      membersPresent: 0,
      guestsPresent: 0,
    });
    expect(roster.data.activity.id).toBe(activity.id);
  });

  test('a deleted member cannot be put on the roster', async ({
    activities,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const gone = await createMember(users, ap.accessToken, {
      homeTownId: 'DLA',
    });
    await expectSuccessResponse(await users.remove(ap.accessToken, gone.id));
    const activity = await createActivity(activities, ap.accessToken, 'DLA', {
      title: 'E2E Attendance Deleted Member',
      ...inProgressDates(),
    });
    await expectAppError(
      await activities.recordAttendance(ap.accessToken, activity.id, {
        attendees: [buildMemberAttendanceEntry(gone.id)],
      }),
      { status: 400, errorCode: 'ERR_ATTENDANCE_MEMBER_NOT_ELIGIBLE' },
    );
  });

  test('a member reads the whole roster, without phone numbers or e-mails', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const memberDla = await loginAs(auth, 'memberDla');
    const pcDla = await loginAs(auth, 'pcDla');
    const pcId = (pcDla.user as { id: string }).id;
    const activity = await createActivity(activities, ap.accessToken, 'DLA', {
      title: 'E2E Attendance Reader',
      ...inProgressDates(),
    });
    await expectSuccessResponse(
      await activities.recordAttendance(ap.accessToken, activity.id, {
        attendees: [
          buildMemberAttendanceEntry(pcId, 'PRESENT'),
          buildGuestAttendanceEntry('E2E Reader Guest', 'PRESENT', {
            phoneNumber: '+237600000002',
          }),
        ],
      }),
    );

    // Managers list members themselves and see contacts.
    const managed = await expectSuccessResponse(
      await activities.getAttendance(ap.accessToken, activity.id),
    );
    expect(managed.data.people).toBeUndefined();

    const read = await expectSuccessResponse(
      await activities.getAttendance(memberDla.accessToken, activity.id),
    );
    const people: Array<Record<string, unknown>> = read.data.people;
    // Absent members are listed too: the reader is one of them.
    const memberId = (memberDla.user as { id: string }).id;
    expect(people.some((person) => person.id === memberId)).toBe(true);
    for (const person of people) {
      expect(person.fullName).toBeTruthy();
      expect(person).not.toHaveProperty('phoneNumber');
      expect(person).not.toHaveProperty('email');
      expect(person).not.toHaveProperty('role');
    }
    const pcLine = read.data.attendees.find(
      (item: { memberId?: string }) => item.memberId === pcId,
    );
    expect(pcLine.member.fullName).toBeTruthy();
    expect(pcLine.member.phoneNumber).toBe('');
    expect(pcLine.member.email).toBeUndefined();
    expect(pcLine.member.role).toBeUndefined();
    const guestLine = read.data.attendees.find(
      (item: { attendeeType: string }) => item.attendeeType === 'GUEST',
    );
    expect(guestLine.guestInfo).toEqual({ fullName: 'E2E Reader Guest' });
  });

  test('validates attendee payloads', async ({ activities, auth }) => {
    const ap = await loginAs(auth, 'ap');
    const memberDla = await loginAs(auth, 'memberDla');
    const memberId = (memberDla.user as { id: string }).id;
    const activity = await createActivity(activities, ap.accessToken, 'EDA', {
      title: 'E2E Attendance Validation',
      ...inProgressDates(),
    });

    const cases: Array<Record<string, unknown>> = [
      // Duplicate member ids.
      {
        attendees: [
          buildMemberAttendanceEntry(memberId),
          buildMemberAttendanceEntry(memberId, 'ABSENT'),
        ],
      },
      // MEMBER without memberId.
      { attendees: [{ attendeeType: 'MEMBER', status: 'PRESENT' }] },
      // MEMBER with malformed memberId.
      {
        attendees: [
          { attendeeType: 'MEMBER', memberId: 'not-an-id', status: 'PRESENT' },
        ],
      },
      // GUEST without fullName.
      {
        attendees: [
          { attendeeType: 'GUEST', guestInfo: {}, status: 'PRESENT' },
        ],
      },
      // Unknown attendeeType / status.
      { attendees: [{ attendeeType: 'VIP', status: 'PRESENT' }] },
      {
        attendees: [
          {
            attendeeType: 'GUEST',
            guestInfo: { fullName: 'X' },
            status: 'MAYBE',
          },
        ],
      },
      // Missing attendees array.
      {},
    ];
    for (const payload of cases) {
      await expectAppError(
        await activities.recordAttendance(ap.accessToken, activity.id, payload),
        { status: 400 },
      );
    }
  });

  test('rejects recording on cancelled activities and for MEMBER actors', async ({
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const memberDla = await loginAs(auth, 'memberDla');
    const activity = await createActivity(activities, ap.accessToken, 'EDA', {
      title: 'E2E Attendance Cancelled',
      ...inProgressDates(),
    });
    await expectSuccessResponse(
      await activities.update(ap.accessToken, activity.id, {
        status: 'CANCELLED',
      }),
      { successCode: 'SUCCESS_ACTIVITY_CANCELLED' },
    );
    await expectAppError(
      await activities.recordAttendance(ap.accessToken, activity.id, {
        attendees: [],
      }),
      { status: 400, errorCode: 'ERR_ACTIVITY_CANCELLED' },
    );

    const live = await createActivity(activities, ap.accessToken, 'EDA', {
      title: 'E2E Attendance Member Actor',
      ...inProgressDates(),
    });
    await expectAppError(
      await activities.recordAttendance(memberDla.accessToken, live.id, {
        attendees: [],
      }),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );
  });

  test.describe('lock / unlock', () => {
    test('locks attendance on a live activity and blocks further records', async ({
      activities,
      auth,
    }) => {
      const ap = await loginAs(auth, 'ap');
      const activity = await createActivity(activities, ap.accessToken, 'EDA', {
        title: 'E2E Attendance Lock',
        ...inProgressDates(),
      });
      await expectSuccessResponse(
        await activities.recordAttendance(ap.accessToken, activity.id, {
          attendees: [buildGuestAttendanceEntry('E2E Lock Guest')],
        }),
        { successCode: 'SUCCESS_ATTENDANCE_RECORDED' },
      );

      const locked = await expectSuccessResponse(
        await activities.lockAttendance(
          ap.accessToken,
          activity.id,
          'E2E final count',
        ),
        { successCode: 'SUCCESS_ATTENDANCE_LOCKED' },
      );
      expect(locked.data.isAttendanceLocked).toBe(true);
      expect(locked.data.attendanceLockedByName).toBeTruthy();

      const roster = await expectSuccessResponse(
        await activities.getAttendance(ap.accessToken, activity.id),
      );
      expect(roster.data.isLocked).toBe(true);
      expect(roster.data.lockReason).toBe('E2E final count');

      await expectAppError(
        await activities.recordAttendance(ap.accessToken, activity.id, {
          attendees: [],
        }),
        { status: 400, errorCode: 'ERR_ACTIVITY_ALREADY_COMPLETED' },
      );
    });

    test('refuses to lock an attendance that was never saved', async ({
      activities,
      auth,
    }) => {
      const ap = await loginAs(auth, 'ap');
      const activity = await createActivity(activities, ap.accessToken, 'EDA', {
        title: 'E2E Attendance Lock Empty',
        ...inProgressDates(),
      });
      await expectAppError(
        await activities.lockAttendance(ap.accessToken, activity.id),
        { status: 400, errorCode: 'ERR_ATTENDANCE_EMPTY' },
      );
    });

    test('refuses to lock a scheduled activity', async ({
      activities,
      auth,
    }) => {
      const ap = await loginAs(auth, 'ap');
      const activity = await createActivity(activities, ap.accessToken, 'EDA', {
        title: 'E2E Attendance Lock Scheduled',
        ...scheduledDates(3),
      });
      await expectAppError(
        await activities.lockAttendance(ap.accessToken, activity.id),
        { status: 400, errorCode: 'ERR_ATTENDANCE_NOT_STARTED' },
      );
    });

    test('PC can lock but only AP can unlock; unlock restores recording', async ({
      activities,
      auth,
    }) => {
      const ap = await loginAs(auth, 'ap');
      const pcDla = await loginAs(auth, 'pcDla');
      const activity = await createActivity(activities, ap.accessToken, 'DLA', {
        title: 'E2E Attendance Unlock',
        ...inProgressDates(),
      });

      // PC(DLA) can lock a DLA-hosted activity once its attendance is saved.
      await expectSuccessResponse(
        await activities.recordAttendance(pcDla.accessToken, activity.id, {
          attendees: [buildGuestAttendanceEntry('E2E Before Lock')],
        }),
        { successCode: 'SUCCESS_ATTENDANCE_RECORDED' },
      );
      await expectSuccessResponse(
        await activities.lockAttendance(pcDla.accessToken, activity.id),
        { successCode: 'SUCCESS_ATTENDANCE_LOCKED' },
      );

      // PC cannot unlock.
      await expectAppError(
        await activities.unlockAttendance(pcDla.accessToken, activity.id),
        { status: 403, errorCode: 'ERR_FORBIDDEN' },
      );

      // MEMBER cannot unlock either (role not in policy).
      const memberDla = await loginAs(auth, 'memberDla');
      await expectAppError(
        await activities.unlockAttendance(memberDla.accessToken, activity.id),
        { status: 403, errorCode: 'ERR_FORBIDDEN' },
      );

      // AP unlocks → flags cleared, audit entry added, recording works again.
      const unlocked = await expectSuccessResponse(
        await activities.unlockAttendance(
          ap.accessToken,
          activity.id,
          'E2E reopen roster',
        ),
        { successCode: 'SUCCESS_ATTENDANCE_UNLOCKED' },
      );
      expect(unlocked.data.isAttendanceLocked).toBe(false);
      const lastLog = unlocked.data.changeHistory.at(-1) as any;
      expect(lastLog.changeType).toBe('ATTENDANCE_LOCK_OVERRIDE');
      expect(lastLog.reason).toBe('E2E reopen roster');

      await expectSuccessResponse(
        await activities.recordAttendance(ap.accessToken, activity.id, {
          attendees: [buildGuestAttendanceEntry('E2E After Unlock')],
        }),
        { successCode: 'SUCCESS_ATTENDANCE_RECORDED' },
      );
    });

    test('unlock rejects an activity that was never locked', async ({
      activities,
      auth,
    }) => {
      const ap = await loginAs(auth, 'ap');
      const activity = await createActivity(activities, ap.accessToken, 'EDA', {
        title: 'E2E Attendance Unlock Quirk',
        ...inProgressDates(),
      });
      await expectAppError(
        await activities.unlockAttendance(ap.accessToken, activity.id),
        { status: 400, errorCode: 'ERR_ATTENDANCE_NOT_LOCKED' },
      );
    });
  });
});
