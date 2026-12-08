import type { INotification } from '@jrs/client-core';
import { useTranslation } from '@jrs/client-core';
import type { ITown } from '@jrs/shared';
import { Buildings, CaretRight, Check, Clock } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../Button';
import { formatRelativeTime, getVisualConfig } from './notification-bell.utils';

interface NotificationBellItemProps {
  item: INotification;
  availableTowns: ITown[];
  onClick: (item: INotification) => void;
  onQuickMarkRead: (e: React.MouseEvent, id: string) => void;
}

export const NotificationBellItem: React.FC<NotificationBellItemProps> = ({
  item,
  availableTowns,
  onClick,
  onQuickMarkRead,
}) => {
  const { t } = useTranslation();

  const title = t(item.titleKey, {
    defaultValue: item.titleKey,
    ...(item.titleParams || {}),
  });
  const body = t(item.bodyKey, {
    defaultValue: item.bodyKey,
    ...(item.bodyParams || {}),
  });
  const visuals = getVisualConfig(item, t);
  const itemTown = availableTowns.find(
    (town) =>
      town.id === item.townId ||
      town.id === item.resource?.townId ||
      town.code.toUpperCase() ===
        (item.townId || item.resource?.townId)?.toUpperCase(),
  );

  return (
    <div
      onClick={() => onClick(item)}
      className={`group relative p-3 rounded-lg border transition-all cursor-pointer overflow-hidden ${
        item.read
          ? 'bg-white hover:bg-[#fffcf9] border-[#f0eae6] hover:border-[#dbcac2] shadow-2xs'
          : 'bg-[#fffcf9] hover:bg-white border-[#fbd4c6] shadow-xs hover:border-[#f9beaa]'
      }`}
    >
      {/* Left accent bar for unread items */}
      {!item.read && (
        <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary-container rounded-l-lg" />
      )}

      <div className="flex items-start gap-3">
        {/* Categorized Visual Avatar */}
        <div
          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${visuals.badgeBg} ${visuals.badgeText} ${visuals.badgeBorder} shadow-2xs mt-0.5`}
        >
          {visuals.icon}
        </div>

        {/* Text and Actions */}
        <div className="flex-1 min-w-0">
          {/* Badges & Timestamp */}
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border tracking-wider uppercase ${visuals.badgeBg} ${visuals.badgeText} ${visuals.badgeBorder}`}
              >
                {visuals.categoryLabel}
              </span>

              {itemTown && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-surface-container-low text-outline text-[10px] font-semibold border border-[#ecdcd4]">
                  <Buildings size={11} weight="bold" />
                  <span>{itemTown.name}</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] font-medium text-outline flex items-center gap-1">
                <Clock size={12} weight="bold" />
                {formatRelativeTime(item.createdAt, t)}
              </span>

              {!item.read && (
                <span className="w-2 h-2 rounded-full bg-primary-container ring-3 ring-primary-container/20 animate-pulse" />
              )}
            </div>
          </div>

          {/* Title */}
          <h4
            className={`text-xs mb-0.5 leading-snug line-clamp-1 ${
              item.read
                ? 'font-semibold text-on-surface'
                : 'font-bold text-on-surface'
            }`}
          >
            {title}
          </h4>

          {/* Body */}
          <p className="text-xs text-on-surface-variant line-clamp-2 leading-relaxed">
            {body}
          </p>

          {/* Footer Action Preview */}
          <div className="mt-2 pt-1.5 border-t border-[#f7f0ec] flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-primary-container flex items-center gap-1 group-hover:underline">
              <span>{t('notifications:viewDetails', 'Details')}</span>
              <CaretRight
                size={12}
                weight="bold"
                className="transition-transform group-hover:translate-x-0.5"
              />
            </span>

            {!item.read && (
              <Button
                variant="custom"
                type="button"
                onClick={(e) => onQuickMarkRead(e, item._id)}
                className="text-[11px] font-bold text-outline hover:text-on-surface px-2 py-0.5 rounded hover:bg-surface-container-low transition flex items-center gap-1 cursor-pointer"
                title={t('notifications:markRead', 'Mark as read')}
              >
                <Check size={12} weight="bold" />
                <span>{t('notifications:markRead', 'Mark read')}</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
