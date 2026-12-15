import type { INotification } from '@jrs/client-core';
import { useTranslation } from '@jrs/client-core';
import type { ITown } from '@jrs/shared';
import { Buildings, CaretRight, Check, Clock } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';
import { formatRelativeTime, getVisualConfig } from './notifications.utils';

interface NotificationCardProps {
  item: INotification;
  availableTowns: ITown[];
  onClick: (item: INotification) => void;
  onMarkRead: (id: string) => void;
}

export const NotificationCard: React.FC<NotificationCardProps> = ({
  item,
  availableTowns,
  onClick,
  onMarkRead,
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
    <article
      className={`group relative overflow-hidden rounded-sm border p-4 transition-all ${
        item.read
          ? 'border-surface-container-highest bg-white hover:border-peach-border hover:shadow-xs'
          : 'border-peach-border bg-[#fffaf7] shadow-[0_4px_16px_rgba(112,68,48,0.08)] hover:border-primary-container/50 hover:bg-white hover:shadow-sm'
      }`}
    >
      <button
        type="button"
        aria-label={`${title}. ${body}`}
        onClick={() => onClick(item)}
        className="absolute inset-0 z-0 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-container/30"
      />
      {/* Left vertical terracotta highlight indicator for unread notifications */}
      {!item.read && (
        <div className="absolute bottom-0 left-0 top-0 w-1 bg-primary-container" />
      )}

      <div className="pointer-events-none relative z-10 flex items-start gap-3.5">
        {/* Visual Category Badge */}
        <div
          className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border ${visuals.badgeBg} ${visuals.badgeText} ${visuals.badgeBorder}`}
        >
          {visuals.icon}
        </div>

        {/* Main Notification Content */}
        <div className="flex-1 min-w-0">
          {/* Top Badges & Timestamp */}
          <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`rounded-sm border px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.12em] ${visuals.badgeBg} ${visuals.badgeText} ${visuals.badgeBorder}`}
              >
                {visuals.categoryLabel}
              </span>

              {itemTown && (
                <span className="inline-flex items-center gap-1 rounded-sm bg-surface-container-low px-2 py-0.5 text-[10px] font-semibold text-on-surface-variant">
                  <Buildings size={12} weight="bold" />
                  <span>{itemTown.name}</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-medium text-outline flex items-center gap-1">
                <Clock size={12} weight="bold" />
                {formatRelativeTime(item.createdAt, t)}
              </span>

              {!item.read && (
                <span className="w-2 h-2 rounded-full bg-primary-container ring-3 ring-primary-container/20" />
              )}
            </div>
          </div>

          {/* Title */}
          <h4
            className={`text-[14px] leading-snug tracking-[-0.01em] ${
              item.read
                ? 'font-semibold text-on-surface'
                : 'font-bold text-on-surface'
            }`}
          >
            {title}
          </h4>

          {/* Body */}
          <p className="mt-1.5 max-w-4xl text-xs leading-relaxed text-on-surface-variant">
            {body}
          </p>

          {/* Footer actions */}
          {(item.resource || !item.read) && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-surface-container pt-2.5">
              {item.resource ? (
                <span className="flex items-center gap-1 text-xs font-bold text-primary-container group-hover:underline">
                  <span>{t('notifications:viewDetails', 'View details')}</span>
                  <CaretRight
                    size={13}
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
                  onClick={(e) => {
                    e.stopPropagation();
                    onMarkRead(item._id);
                  }}
                  className="pointer-events-auto relative z-10 flex h-7 cursor-pointer items-center gap-1 rounded-sm border border-surface-container-highest bg-white px-2.5 text-[11px] font-semibold text-on-surface-variant transition hover:border-peach-border hover:bg-surface-container-low hover:text-on-surface"
                >
                  <Check size={12} weight="bold" />
                  <span>{t('notifications:markRead', 'Mark read')}</span>
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
