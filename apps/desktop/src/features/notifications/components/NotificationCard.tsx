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
    <div
      onClick={() => onClick(item)}
      className={`group relative p-4 rounded-lg border transition-all cursor-pointer ${
        item.read
          ? 'bg-white hover:bg-[#fffcf9] border-surface-container-highest hover:border-[#dbcac2] shadow-2xs hover:shadow-xs'
          : 'bg-[#fffcf9] hover:bg-white border-[#f8c4b2] shadow-xs hover:border-primary-container/60 hover:shadow-sm'
      }`}
    >
      {/* Left vertical terracotta highlight indicator for unread notifications */}
      {!item.read && (
        <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary-container rounded-l-lg" />
      )}

      <div className="flex items-start gap-3.5">
        {/* Visual Category Badge */}
        <div
          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border ${visuals.badgeBg} ${visuals.badgeText} ${visuals.badgeBorder} shadow-2xs mt-0.5`}
        >
          {visuals.icon}
        </div>

        {/* Main Notification Content */}
        <div className="flex-1 min-w-0">
          {/* Top Badges & Timestamp */}
          <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${visuals.badgeBg} ${visuals.badgeText} ${visuals.badgeBorder}`}
              >
                {visuals.categoryLabel}
              </span>

              {itemTown && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-container-low text-on-surface-variant text-[10px] font-semibold border border-surface-container-highest">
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
            className={`text-sm leading-snug ${
              item.read
                ? 'font-semibold text-on-surface'
                : 'font-bold text-on-surface'
            }`}
          >
            {title}
          </h4>

          {/* Body */}
          <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
            {body}
          </p>

          {/* Footer Action Strip */}
          <div className="mt-3 pt-2.5 border-t border-surface-container flex items-center justify-between gap-3 flex-wrap">
            {item.resource ? (
              <span className="text-xs font-bold text-primary-container flex items-center gap-1 group-hover:underline">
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
                className="h-7 px-2.5 rounded-md bg-surface-container-low hover:bg-[#f2e6e0] text-on-surface-variant hover:text-on-surface border border-surface-container-highest text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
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
