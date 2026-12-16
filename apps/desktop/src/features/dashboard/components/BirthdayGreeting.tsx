import { useDashboardOverviewQuery, useTownContext } from '@jrs/client-core';
import type { IUpcomingBirthday } from '@jrs/shared';
import { useEffect, useState } from 'react';
import { tauriStoreAdapter } from '../../../storage/tauri-store.adapter';
import { BirthdayCelebrationOverlay } from './BirthdayCelebrationOverlay';

/**
 * Opens the birthday screen by itself, the first time someone uses the app on a
 * day with a birthday in the town they are in.
 */
export function BirthdayGreeting({ userId }: { userId: string }) {
  const { activeTown } = useTownContext();
  const [openedAt] = useState(() => new Date());
  const [celebrants, setCelebrants] = useState<IUpcomingBirthday[]>([]);

  // The same request as the dashboard's first one, so it is only sent once.
  const { data } = useDashboardOverviewQuery({
    townId: activeTown?.id,
    period: 'month',
    year: openedAt.getFullYear(),
    month: openedAt.getMonth() + 1,
  });
  const todayCelebrants = data?.todayCelebrants;

  useEffect(() => {
    const now = new Date();
    // The answer can be one that was saved on an earlier day.
    const bornToday = (todayCelebrants ?? []).filter(
      ({ birthMonth, birthDay }) =>
        birthMonth === now.getMonth() + 1 && birthDay === now.getDate(),
    );
    if (bornToday.length === 0) return;

    let isCurrent = true;
    const showOncePerDay = async () => {
      const storageKey = `jrs_birthdays_shown_${userId}`;
      const today = now.toDateString();
      const lastShown = await tauriStoreAdapter.getItem(storageKey);
      if (!isCurrent || lastShown === today) return;
      setCelebrants(bornToday);
      await tauriStoreAdapter.setItem(storageKey, today);
    };
    void showOncePerDay();
    return () => {
      isCurrent = false;
    };
  }, [todayCelebrants, userId]);

  if (celebrants.length === 0) return null;
  return (
    <BirthdayCelebrationOverlay
      celebrants={celebrants}
      currentUserId={userId}
      onClose={() => setCelebrants([])}
    />
  );
}
