import {
  type INotification,
  type NotificationResource,
  toast,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
  useNotificationsSubscription,
  useTownContext,
  useTranslation,
  useUnreadNotificationCountQuery,
} from '@jrs/client-core';
import { Bell } from '@phosphor-icons/react';
import { AnimatePresence } from 'motion/react';
import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getDesktopPreferences } from '../../features/settings/preferences';
import { Button } from '../Button';
import { NotificationBellPanel } from './NotificationBellPanel';
import { triggerNativeDesktopNotification } from './notification-bell.utils';

interface NotificationBellProps {
  onNavigateToResource?: (resource: NotificationResource) => void;
  onOpenNotificationsPage?: () => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  onNavigateToResource,
  onOpenNotificationsPage,
}) => {
  const { t } = useTranslation();
  const { setActiveTownId, availableTowns } = useTownContext();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Queries & Mutations
  const { data: unreadCount = 0 } = useUnreadNotificationCountQuery();
  const { data: notificationsData, isLoading } = useNotificationsQuery({
    unreadOnly: activeTab === 'unread',
    limit: 25,
  });

  const markReadMutation = useMarkNotificationReadMutation();
  const markAllReadMutation = useMarkAllNotificationsReadMutation();

  // Real-time WebSocket subscription & Native Notification integration
  const handleIncomingNotification = useCallback(
    async (notification: INotification) => {
      const title = t(notification.titleKey, {
        defaultValue: notification.titleKey,
        ...(notification.titleParams || {}),
      });
      const body = t(notification.bodyKey, {
        defaultValue: notification.bodyKey,
        ...(notification.bodyParams || {}),
      });

      // Always dispatch native OS push notification
      const preferences = getDesktopPreferences();
      if (preferences.desktopNotifications)
        await triggerNativeDesktopNotification(title, body);

      // In-app toast feedback
      if (preferences.notificationPopups)
        toast.info(body, {
          title,
          duration: 5000,
        });
    },
    [t],
  );

  const { status: socketStatus } = useNotificationsSubscription({
    onNotificationReceived: handleIncomingNotification,
  });

  // Close dropdown on outside click or escape
  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleNotificationClick = (notification: INotification) => {
    if (!notification.read) {
      markReadMutation.mutate(notification._id);
    }

    if (notification.resource && onNavigateToResource) {
      // Auto-switch town context if townId is specified and user has access
      if (notification.resource.townId) {
        const hasAccess = availableTowns.some(
          (town) =>
            town.id === notification.resource?.townId ||
            town.code?.toLowerCase() ===
              notification.resource?.townId?.toLowerCase(),
        );
        if (hasAccess) {
          void setActiveTownId(notification.resource.townId);
        }
      }

      onNavigateToResource(notification.resource);
      setIsOpen(false);
    }
  };

  const handleQuickMarkRead = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    markReadMutation.mutate(id);
  };

  const handleSeeAll = () => {
    setIsOpen(false);
    onOpenNotificationsPage?.();
  };

  const notifications = notificationsData?.data || [];
  const totalCount = notificationsData?.total || notifications.length;

  return (
    <div ref={dropdownRef} className="relative">
      {/* Header notification launcher */}
      <Button
        variant="custom"
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-sm border transition-all ${
          isOpen
            ? 'border-primary-container bg-[#fff5f0] text-primary-container ring-2 ring-primary-container/20 shadow-xs'
            : 'border-surface-container-highest bg-white hover:bg-surface-container-low hover:border-[#dbcac2] text-on-surface-variant shadow-2xs'
        }`}
        aria-label={t('notifications:viewNotifications')}
        aria-expanded={isOpen}
      >
        <Bell size={19} weight={isOpen || unreadCount > 0 ? 'fill' : 'bold'} />

        {/* Unread badge with subtle ping */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-primary-container text-[10px] font-black text-white shadow-sm ring-2 ring-white">
            <span className="absolute inset-0 rounded-full bg-primary-container animate-ping opacity-35" />
            <span className="relative z-10">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          </span>
        )}
      </Button>

      {/* Notification dropdown */}
      <AnimatePresence>
        {isOpen && (
          <NotificationBellPanel
            unreadCount={unreadCount}
            totalCount={totalCount}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            notifications={notifications}
            isLoading={isLoading}
            availableTowns={availableTowns}
            onItemClick={handleNotificationClick}
            onQuickMarkRead={handleQuickMarkRead}
            onClose={() => setIsOpen(false)}
            onMarkAllRead={() => markAllReadMutation.mutate()}
            isMarkAllPending={markAllReadMutation.isPending}
            socketStatus={socketStatus}
            onSeeAll={handleSeeAll}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
