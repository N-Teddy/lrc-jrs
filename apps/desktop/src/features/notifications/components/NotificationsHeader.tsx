import { useTranslation } from '@jrs/client-core';
import { ArrowsClockwise, Bell, Check, Checks } from '@phosphor-icons/react';
import type React from 'react';

interface NotificationsHeaderProps {
  unreadCount: number;
  onRefresh: () => void;
  isRefetching: boolean;
  onMarkAllRead: () => void;
  isMarkAllPending: boolean;
}

export const NotificationsHeader: React.FC<NotificationsHeaderProps> = ({
  unreadCount,
  onRefresh,
  isRefetching,
  onMarkAllRead,
  isMarkAllPending,
}) => {
  const { t } = useTranslation();

  return (
    <div className="relative rounded-sm bg-white border border-surface-container-highest p-6 shadow-xs overflow-hidden flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3.5">
        <div className="w-12 h-12 rounded-lg bg-[#fff5f0] border border-peach-subtle text-primary-container flex items-center justify-center shrink-0 shadow-2xs">
          <Bell size={24} weight="duotone" />
        </div>
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-on-surface tracking-tight">
              {t('notifications:pageTitle', 'Notifications & Alerts')}
            </h2>
            {unreadCount > 0 ? (
              <span className="px-2.5 py-0.5 rounded-sm bg-on-primary-container text-primary-container border border-peach-subtle text-xs font-bold">
                {unreadCount} {t('notifications:unread', 'unread')}
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-sm bg-brand-secondary-subtle text-success-text border border-secondary-container text-xs font-bold flex items-center gap-1">
                <Check size={12} weight="bold" />
                <span>{t('notifications:allCaughtUp', 'All caught up')}</span>
              </span>
            )}
          </div>
          <p className="text-xs text-outline mt-0.5 font-medium">
            {t(
              'notifications:pageSubtitle',
              'Live archive and activity alerts across all fellowship towns',
            )}
          </p>
        </div>
      </div>

      {/* Global Actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefetching}
          className="h-9 px-3 rounded-lg border border-surface-container-highest bg-white hover:bg-surface-container-low text-on-surface-variant text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
          title={t('notifications:refresh', 'Refresh notifications')}
        >
          <ArrowsClockwise
            size={15}
            weight="bold"
            className={isRefetching ? 'animate-spin' : ''}
          />
          <span className="hidden sm:inline">
            {t('common:refresh', 'Refresh')}
          </span>
        </button>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllRead}
            disabled={isMarkAllPending}
            className="h-9 px-3.5 rounded-lg bg-primary-container hover:bg-[#9e3f1c] text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
          >
            <Checks size={16} weight="bold" />
            <span>{t('notifications:markAllRead', 'Mark all as read')}</span>
          </button>
        )}
      </div>
    </div>
  );
};
