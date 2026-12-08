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
      className="absolute right-0 top-12 z-50 w-[420px] sm:w-[460px] rounded-md bg-white/98 backdrop-blur-xl border border-surface-container-highest shadow-[0_20px_50px_-10px_rgba(30,27,25,0.18)] overflow-hidden flex flex-col"
    >
      {/* Header Toolbar */}
      <div className="p-3.5 border-b border-[#f2eae5] bg-gradient-to-b from-[#fffbf9] to-white flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#fff5f0] text-primary-container border border-peach-subtle flex items-center justify-center shadow-2xs">
            <Bell size={17} weight="fill" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-on-surface tracking-tight">
                {t('notifications:title', 'Notifications')}
              </h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-on-primary-container text-primary-container border border-peach-subtle text-[10px] font-bold">
                  {unreadCount} {t('notifications:unread', 'unread')}
                </span>
              )}
            </div>
            <p className="text-[11px] text-outline font-medium leading-none mt-0.5">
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
              className="h-7 px-2.5 rounded-md bg-surface-container-low hover:bg-[#f2e6e0] text-primary-container text-xs font-bold transition flex items-center gap-1 cursor-pointer disabled:opacity-50 border border-[#ecdcd4] shadow-2xs"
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
            className="h-7 w-7 rounded-md text-outline hover:text-on-surface hover:bg-surface-container-low transition flex items-center justify-center cursor-pointer"
            aria-label={t('notifications:closeNotifications')}
          >
            <X size={15} weight="bold" />
          </Button>
        </div>
      </div>

      {/* Segmented Filter Pills */}
      <div className="px-3 py-2 bg-[#faf7f4] border-b border-[#f2eae5] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#eee6e0] border border-[#e4d8d0] w-full">
          <Button
            variant="custom"
            type="button"
            onClick={() => onTabChange('all')}
            className={`flex-1 py-1 px-3 rounded-md text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'all'
                ? 'bg-white text-on-surface shadow-2xs'
                : 'text-outline hover:text-on-surface'
            }`}
          >
            <span>{t('notifications:all', 'All')}</span>
            <span
              className={`px-1.5 py-0.2 rounded-md text-[10px] font-bold ${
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
            className={`flex-1 py-1 px-3 rounded-md text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'unread'
                ? 'bg-white text-primary-container shadow-2xs'
                : 'text-outline hover:text-on-surface'
            }`}
          >
            <span>{t('notifications:unread', 'Unread')}</span>
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-md bg-primary-container text-white text-[10px] font-bold">
                {unreadCount}
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* Notification Scrollable Feed */}
      <div className="max-h-[390px] overflow-y-auto p-2 space-y-1.5 divide-y-0 scrollbar-thin scrollbar-thumb-surface-container-highest">
        {isLoading ? (
          /* Shimmer rows */
          <div className="space-y-2 p-2">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="p-3.5 rounded-lg bg-white border border-[#f0eae6] flex items-start gap-3 animate-pulse"
              >
                <div className="w-9 h-9 rounded-lg bg-[#f2ede9] shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 bg-[#f2ede9] rounded w-2/3" />
                  <div className="h-3 bg-[#f7f2ef] rounded w-full" />
                  <div className="h-3 bg-[#f7f2ef] rounded w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : notifications.length === 0 ? (
          /* Empty State */
          <div className="py-10 px-6 text-center flex flex-col items-center justify-center">
            <div className="w-20 h-20 rounded-2xl bg-surface-container-low/70 p-1.5 flex items-center justify-center mb-3">
              <img
                src={emptyNotificationsImg}
                alt={t('notifications:noNotifications')}
                className="w-full h-full object-contain rounded-xl select-none pointer-events-none drop-shadow-2xs"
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

      {/* Bottom Footer Bar: Live indicator + Creative "See all" redirect button */}
      <div className="p-3 bg-[#faf7f4] border-t border-[#f2eae5] flex items-center justify-between text-[11px] text-outline">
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

        {/* Dedicated "See all" redirect button */}
        <Button
          variant="primary"
          size="md"
          type="button"
          onClick={onSeeAll}
          className="group"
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
