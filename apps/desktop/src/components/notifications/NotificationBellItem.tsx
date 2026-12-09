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
      className={`group relative cursor-pointer overflow-hidden rounded-sm border p-3.5 outline-none transition-all focus-visible:ring-2 focus-visible:ring-primary-container/30 ${
        item.read
          ? 'border-surface-container-highest bg-white hover:border-peach-border hover:bg-white'
          : 'border-peach-border bg-[#fffaf7] shadow-[0_3px_12px_rgba(112,68,48,0.07)] hover:border-primary-container/45 hover:bg-white'
      }`}
    >
      {/* Left accent bar for unread items */}
      {!item.read && (
        <div className="absolute bottom-0 left-0 top-0 w-1 bg-primary-container" />
      )}

      <div className="flex items-start gap-3">
        {/* Categorized Visual Avatar */}
        <div
          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border ${visuals.badgeBg} ${visuals.badgeText} ${visuals.badgeBorder}`}
        >
          {visuals.icon}
        </div>

        {/* Text and Actions */}
        <div className="flex-1 min-w-0">
          {/* Badges & Timestamp */}
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`rounded-sm border px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.12em] ${visuals.badgeBg} ${visuals.badgeText} ${visuals.badgeBorder}`}
              >
                {visuals.categoryLabel}
              </span>

              {itemTown && (
                <span className="inline-flex items-center gap-1 rounded-sm bg-surface-container-low px-1.5 py-0.5 text-[10px] font-semibold text-outline">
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
            className={`mb-1 line-clamp-1 text-[13px] leading-snug ${
              item.read
                ? 'font-semibold text-on-surface'
                : 'font-bold text-on-surface'
            }`}
          >
            {title}
          </h4>

          {/* Body */}
          <p className="line-clamp-2 text-[11px] leading-[1.55] text-on-surface-variant">
            {body}
          </p>

          {/* Footer actions */}
          {(item.resource || !item.read) && (
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-surface-container pt-2">
              {item.resource ? (
                <span className="flex items-center gap-1 text-[11px] font-bold text-primary-container group-hover:underline">
                  <span>{t('notifications:viewDetails', 'Details')}</span>
                  <CaretRight
                    size={12}
                    weight="bold"
                    className="transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              ) : (
                <span />
              )}

              {!item.read && (
                <Button
                  variant="custom"
                  type="button"
                  onClick={(e) => onQuickMarkRead(e, item._id)}
                  className="flex cursor-pointer items-center gap-1 rounded-sm px-2 py-1 text-[10px] font-bold text-outline transition hover:bg-surface-container-low hover:text-on-surface"
                  title={t('notifications:markRead', 'Mark as read')}
                >
                  <Check size={12} weight="bold" />
                  <span>{t('notifications:markRead', 'Mark read')}</span>
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
