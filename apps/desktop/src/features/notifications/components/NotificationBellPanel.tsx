import {
  type INotification,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
  type useNotificationsSubscription,
  useTranslation,
} from '@jrs/client-core';
import { ArrowRight, Checks, X } from '@phosphor-icons/react';
import { motion } from 'motion/react';
import type React from 'react';
import { useState } from 'react';
import emptyNotificationsImg from '../../../assets/illustrations/empty-notifications.jpg';
import { EmptyState, SegmentedTabs } from '../../../components';
import { Button } from '../../../components/Button';
import { QueryErrorNotice } from '../../../components/QueryErrorNotice';
import { NotificationCard, NotificationSkeletons } from './NotificationCard';

type ConnectionStatus = ReturnType<
  typeof useNotificationsSubscription
>['status'];

interface NotificationBellPanelProps {
  unreadCount: number;
  connection: ConnectionStatus;
  onOpen: (item: INotification) => void;
  onSeeAll: () => void;
  onClose: () => void;
}

/** The latest notifications, below the bell. */
export function NotificationBellPanel({
  unreadCount,
  connection,
  onOpen,
  onSeeAll,
  onClose,
}: NotificationBellPanelProps): React.ReactElement {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const { data, isLoading, isError, refetch } = useNotificationsQuery({
    unreadOnly: tab === 'unread',
    limit: 25,
  });
  const markRead = useMarkNotificationReadMutation();
  const markAllRead = useMarkAllNotificationsReadMutation();

  const handleOpen = (item: INotification) => {
    if (!item.read) markRead.mutate(item._id);
    onOpen(item);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 6, scale: 0.98 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className="absolute right-0 top-12 z-50 flex w-[440px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-sm border border-surface-container-highest border-t-2 border-t-primary-container bg-white shadow-2xl"
    >
      <div className="flex items-center justify-between gap-3 border-b border-surface-container-highest px-4 py-3">
        <h3 className="text-sm font-bold text-on-surface">
          {t('notifications:title')}
        </h3>
        <div className="flex items-center gap-2">
          <SegmentedTabs
            tabs={[
              { id: 'all', label: t('notifications:all') },
              {
                id: 'unread',
                label: t('notifications:unread'),
                count: unreadCount || undefined,
                isUrgent: true,
              },
            ]}
            activeId={tab}
            onChange={setTab}
          />
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label={t('notifications:closeNotifications')}
          >
            <X size={15} weight="bold" />
          </Button>
        </div>
      </div>

      <div className="scrollbar-brand max-h-[420px] space-y-2 overflow-y-auto bg-surface-container-low/35 p-2.5">
        {isError && <QueryErrorNotice onRetry={() => void refetch()} />}
        {isLoading && <NotificationSkeletons />}
        {data?.data.length === 0 && (
          <EmptyState
            size="sm"
            imageSrc={emptyNotificationsImg}
            title={t(
              tab === 'unread'
                ? 'notifications:allCaughtUp'
                : 'notifications:noNotifications',
            )}
            description={t(
              tab === 'unread'
                ? 'notifications:emptyUnreadSubtitle'
                : 'notifications:emptySubtitle',
            )}
          />
        )}
        {data?.data.map((item) => (
          <NotificationCard
            key={item._id}
            compact
            item={item}
            onOpen={handleOpen}
            onMarkRead={(id) => markRead.mutate(id)}
          />
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-surface-container-highest px-4 py-2.5">
        <ConnectionLabel status={connection} />
        <div className="flex items-center gap-1.5">
          {unreadCount > 0 && (
            <Button
              variant="secondary"
              size="icon"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
              title={t('notifications:markAllRead')}
            >
              <Checks size={15} weight="bold" />
            </Button>
          )}
          <Button size="sm" onClick={onSeeAll}>
            {t('notifications:seeAll')}
            <ArrowRight size={13} weight="bold" />
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

function ConnectionLabel({
  status,
}: {
  status: ConnectionStatus;
}): React.ReactElement {
  const { t } = useTranslation();
  const [label, dot, text] =
    status === 'connected'
      ? [
          t('notifications:realtimeConnected'),
          'bg-brand-secondary animate-pulse',
          'text-success-text',
        ]
      : status === 'connecting'
        ? [
            t('notifications:realtimeConnecting'),
            'bg-[#d97706] animate-pulse',
            'text-[#8d6e19]',
          ]
        : [
            t('notifications:realtimeDisconnected'),
            'bg-outline',
            'text-outline',
          ];

  return (
    <span
      className={`flex items-center gap-1.5 text-[11px] font-semibold ${text}`}
    >
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      {label}
    </span>
  );
}
