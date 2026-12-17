import {
  expect,
  expectAppError,
  expectSuccessResponse,
  loginAs,
  requireTownByCode,
  test,
} from '../../src/fixtures';
import { apiPath } from '../../src/platform/api-client';
import { cleanupAllActivities, createActivity } from './helpers';

test.afterEach(async ({ auth, activities }) => {
  await cleanupAllActivities(auth, activities);
});

interface ReservationLink {
  id: string;
  token: string;
  townId: string;
  isActive: boolean;
}

test.describe('Activities — reservations', () => {
  test('a name already reserved is refused with the existing reservation, which can be removed', async ({
    api,
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcDla = await loginAs(auth, 'pcDla');
    const dla = await requireTownByCode(api, 'DLA');
    const activity = await createActivity(activities, ap.accessToken, 'DLA', {
      title: 'E2E Reservation Duplicate',
      activityType: 'CONFERENCE',
    });
    const link = (
      await expectSuccessResponse(
        await activities.createReservationLink(
          pcDla.accessToken,
          activity.id,
          dla.id,
        ),
        { status: 201 },
      )
    ).data as ReservationLink;

    const first = await expectSuccessResponse(
      await activities.publicReserve(link.token, { fullName: 'Jean Dupont' }),
      { status: 201 },
    );
    const firstId = first.data.id as string;
    expect(firstId).toBeTruthy();

    // Same person, other spelling: refused, with the reservation it matches.
    const duplicate = await expectAppError(
      await activities.publicReserve(link.token, { fullName: 'JEAN dupont' }),
      { status: 409, errorCode: 'ERR_RESERVATION_ALREADY_EXISTS' },
    );
    expect(duplicate.details?.reservationId).toBe(firstId);
    await expectAppError(
      await activities.reserveFromApp(pcDla.accessToken, activity.id, {
        townId: dla.id,
        fullName: 'Jean Dupont',
      }),
      { status: 409, errorCode: 'ERR_RESERVATION_ALREADY_EXISTS' },
    );

    // A MEMBER can't remove it; the town's PC can, and the name is free again.
    const memberDla = await loginAs(auth, 'memberDla');
    await expectAppError(
      await activities.removeReservation(
        memberDla.accessToken,
        activity.id,
        firstId,
      ),
      { status: 403 },
    );
    await expectSuccessResponse(
      await activities.removeReservation(
        pcDla.accessToken,
        activity.id,
        firstId,
      ),
    );
    await expectAppError(
      await activities.removeReservation(
        pcDla.accessToken,
        activity.id,
        firstId,
      ),
      { status: 404, errorCode: 'ERR_RESERVATION_NOT_FOUND' },
    );
    await expectSuccessResponse(
      await activities.publicReserve(link.token, { fullName: 'Jean Dupont' }),
      { status: 201 },
    );
  });

  test('the app reserves a member as that member; the public link never takes a member', async ({
    api,
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcDla = await loginAs(auth, 'pcDla');
    const pcYde = await loginAs(auth, 'pcYde');
    const memberDla = await loginAs(auth, 'memberDla');
    const memberId = (memberDla.user as { id: string }).id;
    const pcYdeId = (pcYde.user as { id: string }).id;
    const dla = await requireTownByCode(api, 'DLA');
    const activity = await createActivity(activities, ap.accessToken, 'DLA', {
      title: 'E2E Reservation Member',
      activityType: 'CONFERENCE',
    });
    const link = (
      await expectSuccessResponse(
        await activities.createReservationLink(
          pcDla.accessToken,
          activity.id,
          dla.id,
        ),
        { status: 201 },
      )
    ).data as ReservationLink;

    // The public link refuses a member id outright.
    await expectAppError(
      await activities.publicReserve(link.token, {
        fullName: 'Someone',
        memberId,
      }),
      { status: 400 },
    );

    const reserved = await expectSuccessResponse(
      await activities.reserveFromApp(pcDla.accessToken, activity.id, {
        townId: dla.id,
        memberId,
      }),
      { status: 201 },
    );
    expect(reserved.data.memberId).toBe(memberId);

    // Once per member.
    await expectAppError(
      await activities.reserveFromApp(pcDla.accessToken, activity.id, {
        townId: dla.id,
        memberId,
      }),
      { status: 409, errorCode: 'ERR_RESERVATION_ALREADY_EXISTS' },
    );

    const list = await expectSuccessResponse(
      await activities.reservations(pcDla.accessToken, activity.id),
    );
    expect(list.data).toHaveLength(1);
    expect(list.data[0].memberId).toBe(memberId);

    // The roster counts them as the member, not as a guest.
    const roster = await expectSuccessResponse(
      await activities.getAttendance(ap.accessToken, activity.id),
    );
    const item = roster.data.attendees.find(
      (attendee: { memberId?: string }) => attendee.memberId === memberId,
    );
    expect(item?.attendeeType).toBe('MEMBER');
    expect(item?.status).toBe('ABSENT');

    // Someone from a town that isn't part of the activity can't be picked.
    await expectAppError(
      await activities.reserveFromApp(pcDla.accessToken, activity.id, {
        townId: dla.id,
        memberId: pcYdeId,
      }),
      { status: 400, errorCode: 'ERR_RESERVATION_MEMBER_NOT_ELIGIBLE' },
    );
    // A PC reserves only through their own town.
    await expectAppError(
      await activities.reserveFromApp(pcYde.accessToken, activity.id, {
        townId: dla.id,
        fullName: 'From YDE',
      }),
      { status: 403, errorCode: 'ERR_FORBIDDEN' },
    );
  });

  test('the link of a town taken out of the activity stops working, and its PCs are told', async ({
    api,
    activities,
    auth,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const pcYde = await loginAs(auth, 'pcYde');
    const yde = await requireTownByCode(api, 'YDE');
    const activity = await createActivity(activities, ap.accessToken, 'DLA', {
      title: 'E2E Reservation Removed Town',
      activityType: 'CONFERENCE',
      includedTownIds: [yde.id],
    });
    const link = (
      await expectSuccessResponse(
        await activities.createReservationLink(
          pcYde.accessToken,
          activity.id,
          yde.id,
        ),
        { status: 201 },
      )
    ).data as ReservationLink;
    const before = await expectSuccessResponse(
      await activities.publicReservationInfo(link.token),
    );
    expect(before.data.isExpired).toBe(false);

    await expectSuccessResponse(
      await activities.update(ap.accessToken, activity.id, {
        includedTownIds: [],
      }),
    );

    const after = await expectSuccessResponse(
      await activities.publicReservationInfo(link.token),
    );
    expect(after.data.isExpired).toBe(true);
    await expectAppError(
      await activities.publicReserve(link.token, { fullName: 'Too Late' }),
      { status: 404, errorCode: 'ERR_RESERVATION_LINK_EXPIRED' },
    );

    await expect
      .poll(
        async () => {
          const inbox = await api.get(apiPath('/notifications'), {
            headers: { Authorization: `Bearer ${pcYde.accessToken}` },
          });
          const body = await inbox.json();
          const items: Array<{
            bodyKey: string;
            resource?: { entityId?: string };
          }> = body.data?.data ?? body.data?.items ?? body.data ?? [];
          return items.some(
            (item) =>
              item.bodyKey === 'notifications:activity.townRemovedBody' &&
              item.resource?.entityId === activity.id,
          );
        },
        { timeout: 10_000 },
      )
      .toBe(true);
  });
});
