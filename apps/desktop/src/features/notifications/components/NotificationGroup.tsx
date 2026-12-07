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
    <div className="space-y-2.5">
      <div className="flex items-center gap-2 px-1">
        <span className="text-xs font-black text-on-surface-variant uppercase tracking-wider">
          {group.label}
        </span>
        <span className="text-[10px] font-bold text-outline bg-surface-container-low px-2 py-0.5 rounded-md border border-surface-container-highest">
          {group.items.length}
        </span>
        <div className="flex-1 h-px bg-[#f0eae6]" />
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
    </div>
  );
};
