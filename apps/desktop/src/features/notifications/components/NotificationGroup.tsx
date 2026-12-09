import type { INotification } from '@jrs/client-core';
import type { ITown } from '@jrs/shared';
import type React from 'react';
import { NotificationCard } from './NotificationCard';
import type { NotificationGroup as NotificationGroupData } from './notifications.utils';

interface NotificationGroupProps {
  group: NotificationGroupData;
  availableTowns: ITown[];
  onItemClick: (item: INotification) => void;
  onMarkRead: (id: string) => void;
}

export const NotificationGroup: React.FC<NotificationGroupProps> = ({
  group,
  availableTowns,
  onItemClick,
  onMarkRead,
}) => {
  return (
    <section className="space-y-2.5">
      <div className="flex items-center gap-2 px-0.5">
        <span className="text-[10px] font-black uppercase tracking-[0.14em] text-on-surface-variant">
          {group.label}
        </span>
        <span className="rounded-sm border border-surface-container-highest bg-white px-1.5 py-0.5 text-[10px] font-bold text-outline">
          {group.items.length}
        </span>
        <div className="h-px flex-1 bg-surface-container-highest" />
      </div>

      <div className="space-y-2">
        {group.items.map((item) => (
          <NotificationCard
            key={item._id}
            item={item}
            availableTowns={availableTowns}
            onClick={onItemClick}
            onMarkRead={onMarkRead}
          />
        ))}
      </div>
    </section>
  );
};
