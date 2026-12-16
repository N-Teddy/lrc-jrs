import { useAuth, useTranslation } from '@jrs/client-core';
import type React from 'react';
import { useEffect, useState } from 'react';

/** Kept outside the component: the dashboard closes while the town map is open. */
let session: { userId: string; startedAt: number } | null = null;

function getMinutes(userId: string): number {
  if (session?.userId !== userId) session = { userId, startedAt: Date.now() };
  return Math.floor((Date.now() - session.startedAt) / 60000);
}

export const SessionDuration: React.FC = () => {
  const { t } = useTranslation('dashboard');
  const userId = useAuth().user?.id ?? '';
  const [minutes, setMinutes] = useState(() => getMinutes(userId));

  useEffect(() => {
    const interval = setInterval(() => setMinutes(getMinutes(userId)), 30000);
    return () => clearInterval(interval);
  }, [userId]);

  const hours = Math.floor(minutes / 60);
  return (
    <span className="font-sans font-medium text-on-surface-variant">
      {t('dashboard:footer.connectedDuration', {
        time: hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`,
      })}
    </span>
  );
};
