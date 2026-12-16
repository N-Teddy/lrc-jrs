import {
  type INotification,
  type NotificationResource,
  toast,
  useNotificationsSubscription,
  useTranslation,
  useUnreadNotificationCountQuery,
} from '@jrs/client-core';
import { Bell } from '@phosphor-icons/react';
import { AnimatePresence } from 'motion/react';
import type React from 'react';
import { useCallback, useRef, useState } from 'react';
import { Button } from '../../../components/Button';
import { useDismiss } from '../../../hooks/use-dismiss';
import { getDesktopPreferences } from '../../settings/preferences';
import { showNativeNotification } from '../utils/native-notification';
import { getNotificationText } from '../utils/notification.utils';
import { NotificationBellPanel } from './NotificationBellPanel';

interface NotificationBellProps {
  onNavigateToResource?: (resource: NotificationResource) => void;
  onOpenNotificationsPage?: () => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  onNavigateToResource,
  onOpenNotificationsPage,
}) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data: unreadCount = 0 } = useUnreadNotificationCountQuery();

  // Real-time WebSocket subscription & Native Notification integration
  const handleIncomingNotification = useCallback(
    (notification: INotification) => {
      const { title, body } = getNotificationText(notification, t);

      const preferences = getDesktopPreferences();
      if (preferences.desktopNotifications) {
        void showNativeNotification(title, body);
      }

      if (preferences.notificationPopups) {
        toast.info(body, {
          title,
          duration: 5000,
        });
      }
    },
    [t],
  );

  const { status: connection } = useNotificationsSubscription({
    onNotificationReceived: handleIncomingNotification,
  });

  useDismiss([dropdownRef], () => setIsOpen(false), isOpen);

  return (
    <div ref={dropdownRef} className="relative">
      {/* Header notification launcher */}
      <Button
        variant="custom"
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
            connection={connection}
            onOpen={(item) => {
              if (!item.resource) return;
              onNavigateToResource?.(item.resource);
              setIsOpen(false);
            }}
            onSeeAll={() => {
              setIsOpen(false);
              onOpenNotificationsPage?.();
            }}
            onClose={() => setIsOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
