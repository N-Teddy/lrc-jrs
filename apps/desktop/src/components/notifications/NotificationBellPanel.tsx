import {
  type INotification,
  useNotificationsSubscription,
  useTranslation,
} from '@jrs/client-core';
import type { ITown } from '@jrs/shared';
import {
  ArrowRight,
  Bell,
  Checks,
  CircleNotch,
  X,
} from '@phosphor-icons/react';
import { motion } from 'motion/react';
import type React from 'react';
import emptyNotificationsImg from '../../assets/illustrations/empty-notifications.jpg';
import { Button } from '../Button';
import { NotificationBellItem } from './NotificationBellItem';

interface NotificationBellPanelProps {
  unreadCount: number;
  totalCount: number;
  activeTab: 'all' | 'unread';
  onTabChange: (tab: 'all' | 'unread') => void;
  notifications: INotification[];
  isLoading: boolean;
  availableTowns: ITown[];
  onItemClick: (item: INotification) => void;
  onQuickMarkRead: (e: React.MouseEvent, id: string) => void;
  onClose: () => void;
  onMarkAllRead: () => void;
  isMarkAllPending: boolean;
  socketStatus: ReturnType<typeof useNotificationsSubscription>['status'];
  onSeeAll: () => void;
}

export const NotificationBellPanel: React.FC<NotificationBellPanelProps> = ({
  unreadCount,
  totalCount,
  activeTab,
  onTabChange,
  notifications,
  isLoading,
  availableTowns,
  onItemClick,
  onQuickMarkRead,
  onClose,
  onMarkAllRead,
  isMarkAllPending,
  socketStatus,
  onSeeAll,
}) => {
  const { t } = useTranslation();

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 6, scale: 0.98 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className="absolute right-0 top-12 z-50 flex w-[440px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-sm border border-surface-container-highest border-t-2 border-t-primary-container bg-white/98 shadow-[0_24px_60px_-16px_rgba(44,31,25,0.28)] backdrop-blur-xl"
    >
      {/* Header Toolbar */}
      <div className="flex items-center justify-between border-b border-surface-container-highest bg-white px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-sm border border-peach-border bg-on-primary-container text-primary-container shadow-2xs">
            <Bell size={17} weight="fill" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-on-surface tracking-tight">
                {t('notifications:title', 'Notifications')}
              </h3>
              {unreadCount > 0 && (
                <span className="rounded-sm bg-primary-container px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                  {unreadCount} {t('notifications:unread', 'unread')}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] font-medium leading-none text-outline">
              {t(
                'notifications:centerSubtitle',
                'Hub activities & team alerts',
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {unreadCount > 0 && (
            <Button
              variant="custom"
              type="button"
              onClick={onMarkAllRead}
              disabled={isMarkAllPending}
              className="flex h-8 cursor-pointer items-center gap-1.5 rounded-sm border border-peach-border bg-on-primary-container px-2.5 text-[11px] font-bold text-primary-container transition hover:bg-peach-container disabled:opacity-50"
              title={t('notifications:markAllRead', 'Mark all as read')}
            >
              {isMarkAllPending ? (
                <CircleNotch size={13} className="animate-spin" />
              ) : (
                <Checks size={14} weight="bold" />
              )}
              <span className="hidden sm:inline">
                {t('notifications:markRead', 'Mark read')}
              </span>
            </Button>
          )}

          <Button
            variant="custom"
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-transparent text-outline transition hover:border-surface-container-highest hover:bg-surface-container-low hover:text-on-surface"
            aria-label={t('notifications:closeNotifications')}
          >
            <X size={15} weight="bold" />
          </Button>
        </div>
      </div>

      {/* Segmented filter */}
      <div className="flex items-center justify-between gap-2 border-b border-surface-container-highest bg-surface-container-low/70 px-4 py-2.5">
        <div className="flex w-full items-center gap-1 rounded-sm border border-surface-container-highest bg-surface-container p-0.5">
          <Button
            variant="custom"
            type="button"
            onClick={() => onTabChange('all')}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-bold transition-all ${
              activeTab === 'all'
                ? 'bg-white text-on-surface shadow-2xs'
                : 'text-outline hover:text-on-surface'
            }`}
          >
            <span>{t('notifications:all', 'All')}</span>
            <span
              className={`rounded-sm px-1.5 py-0.2 text-[10px] font-bold ${
                activeTab === 'all'
                  ? 'bg-surface-container-low text-primary-container'
                  : 'bg-[#e2d5cd] text-[#6e5851]'
              }`}
            >
              {totalCount}
            </span>
          </Button>

          <Button
            variant="custom"
            type="button"
            onClick={() => onTabChange('unread')}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-bold transition-all ${
              activeTab === 'unread'
                ? 'bg-white text-primary-container shadow-2xs'
                : 'text-outline hover:text-on-surface'
            }`}
          >
            <span>{t('notifications:unread', 'Unread')}</span>
            {unreadCount > 0 && (
              <span className="rounded-sm bg-primary-container px-1.5 py-0.2 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* Notification Scrollable Feed */}
      <div className="max-h-[420px] space-y-2 overflow-y-auto bg-surface-container-low/35 p-2.5 scrollbar-thin scrollbar-thumb-surface-container-highest">
        {isLoading ? (
          /* Shimmer rows */
          <div className="space-y-2 p-2">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="flex animate-pulse items-start gap-3 rounded-sm border border-surface-container-highest bg-white p-3.5"
              >
                <div className="h-9 w-9 shrink-0 rounded-sm bg-surface-container-highest" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-2/3 rounded-sm bg-[#f2ede9]" />
                  <div className="h-3 w-full rounded-sm bg-[#f7f2ef]" />
                  <div className="h-3 w-1/3 rounded-sm bg-[#f7f2ef]" />
                </div>
              </div>
            ))}
          </div>
        ) : notifications.length === 0 ? (
          /* Empty State */
          <div className="py-10 px-6 text-center flex flex-col items-center justify-center">
            <div className="mb-3 flex h-20 w-20 items-center justify-center rounded-sm border border-surface-container-highest bg-white p-1.5">
              <img
                src={emptyNotificationsImg}
                alt={t('notifications:noNotifications')}
                className="pointer-events-none h-full w-full select-none rounded-sm object-contain drop-shadow-2xs"
                loading="lazy"
              />
            </div>
            <h4 className="text-sm font-bold text-on-surface">
              {activeTab === 'unread'
                ? t('notifications:allCaughtUp', 'All caught up!')
                : t('notifications:noNotifications', 'No notifications yet')}
            </h4>
            <p className="text-xs text-outline max-w-[280px] mt-1 leading-relaxed">
              {activeTab === 'unread'
                ? t(
                    'notifications:emptyUnreadSubtitle',
                    'All your notifications have been viewed.',
                  )
                : t(
                    'notifications:emptySubtitle',
                    'Activity and community notices will appear here.',
                  )}
            </p>
          </div>
        ) : (
          /* Rich Notification Item Cards */
          notifications.map((item) => (
            <NotificationBellItem
              key={item._id}
              item={item}
              availableTowns={availableTowns}
              onClick={onItemClick}
              onQuickMarkRead={onQuickMarkRead}
            />
          ))
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-surface-container-highest bg-white px-4 py-2.5 text-[11px] text-outline">
        <div className="flex items-center gap-1.5 font-medium">
          {socketStatus === 'connected' ? (
            <>
              <span className="w-2 h-2 rounded-full bg-brand-secondary animate-pulse" />
              <span className="text-success-text font-semibold">
                {t('notifications:realtimeConnected', 'Live')}
              </span>
            </>
          ) : socketStatus === 'connecting' ? (
            <>
              <span className="w-2 h-2 rounded-full bg-[#d97706] animate-pulse" />
              <span className="text-[#8d6e19] font-medium">
                {t('notifications:realtimeConnecting', 'Connecting...')}
              </span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-outline" />
              <span className="text-outline font-medium">
                {t('notifications:realtimeDisconnected', 'Offline')}
              </span>
            </>
          )}
        </div>

        <Button
          variant="custom"
          type="button"
          onClick={onSeeAll}
          className="group flex h-8 cursor-pointer items-center gap-1.5 rounded-sm bg-primary-container px-3 text-[11px] font-bold text-white shadow-xs transition hover:bg-primary-container/90"
        >
          <span>{t('notifications:seeAll', 'See all')}</span>
          <ArrowRight
            size={13}
            weight="bold"
            className="transition-transform group-hover:translate-x-0.5"
          />
        </Button>
      </div>
    </motion.div>
  );
};
