import type { INotification, SessionEndReason } from '@jrs/shared';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import { useAuth } from '../context/auth.context';
import { useHttp } from '../context/http.context';
import { i18n } from '../i18n/i18n';
import { queryKeys } from '../query/query-keys';
import { toast } from '../toast/toast.context';

export type SocketStatus = 'connected' | 'connecting' | 'disconnected';

export interface WebSocketContextValue {
  socket: Socket | null;
  status: SocketStatus;
  isConnected: boolean;
  isConnecting: boolean;
  isDisconnected: boolean;
  subscribeToNotifications: (
    handler: (notification: INotification) => void,
  ) => () => void;
}

const defaultContext: WebSocketContextValue = {
  socket: null,
  status: 'disconnected',
  isConnected: false,
  isConnecting: false,
  isDisconnected: true,
  subscribeToNotifications: () => () => {},
};

/**
 * Someone else changed something: refresh the lists that show it, so open
 * pages do not keep the old data until the next manual refresh.
 */
function refreshListsFor(
  queryClient: QueryClient,
  notification: INotification,
): void {
  const refresh = (queryKey: readonly unknown[]) =>
    void queryClient.invalidateQueries({ queryKey });
  const action = notification.action ?? '';
  const resource = notification.resource;
  const entityType = resource?.entityType;

  if (
    action.includes('INTAKE') ||
    action.includes('MEMBER') ||
    entityType === 'INTAKE' ||
    entityType === 'MEMBER' ||
    entityType === 'ACCESS'
  ) {
    refresh(queryKeys.registrationLinks.all);
    refresh(queryKeys.users.all);
    refresh(queryKeys.dashboard.all);
  }

  switch (entityType) {
    case 'TOWN_TRANSFER':
      // Covers the member lists, the town figures and the transfer history.
      refresh(queryKeys.users.all);
      refresh(queryKeys.dashboard.all);
      break;
    case 'ACTIVITY':
      refresh(queryKeys.activities.all);
      refresh(queryKeys.dashboard.all);
      break;
    case 'ATTENDANCE':
      refresh(queryKeys.activities.all);
      refresh(queryKeys.dashboard.all);
      // Attendance notices point at the activity.
      if (resource?.entityId) {
        refresh(queryKeys.attendance.byActivity(resource.entityId));
      }
      break;
    case 'REPORT':
    case 'DRIVE_FILE':
      refresh(['activities', 'drive-files']);
      refresh(['activities', 'report-folders']);
      break;
    default:
      break;
  }
}

const WebSocketContext = createContext<WebSocketContextValue>(defaultContext);

export interface WebSocketProviderProps {
  children: React.ReactNode;
}

export const WebSocketProvider: React.FC<WebSocketProviderProps> = ({
  children,
}) => {
  const { user, isAuthenticated, token, endLocalSession } = useAuth();
  const userId = user?.id;
  const http = useHttp();
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<SocketStatus>('disconnected');
  const socketRef = useRef<Socket | null>(null);
  const notificationListenersRef = useRef<
    Set<(notification: INotification) => void>
  >(new Set());

  const subscribeToNotifications = useCallback(
    (handler: (notification: INotification) => void) => {
      notificationListenersRef.current.add(handler);
      return () => {
        notificationListenersRef.current.delete(handler);
      };
    },
    [],
  );

  useEffect(() => {
    if (!isAuthenticated || !token || !userId) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setStatus('disconnected');
      return;
    }

    const baseUrl =
      (typeof http?.getBaseUrl === 'function' ? http.getBaseUrl() : '') ||
      'http://localhost:3000/api';
    const socketHost = baseUrl.replace(/\/api\/?$/, '');

    setStatus('connecting');

    try {
      const socket = io(`${socketHost}/notifications`, {
        auth: async (cb: (data: { token: string | null }) => void) => {
          const storedToken =
            (await http.getStorage().getItem('jrs_access_token')) || token;
          cb({ token: storedToken });
        },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 2000,
        reconnectionDelayMax: 5000,
      });

      const reconnectWhenAvailable = () => {
        if (navigator.onLine && !socket.connected) {
          socket.connect();
        }
      };
      const reconnectWhenVisible = () => {
        if (document.visibilityState === 'visible') {
          reconnectWhenAvailable();
        }
      };

      window.addEventListener('online', reconnectWhenAvailable);
      document.addEventListener('visibilitychange', reconnectWhenVisible);

      socketRef.current = socket;

      socket.on('connect', () => {
        setStatus('connected');
        // Refresh notifications & unread count upon successful connection/reconnection
        queryClient.invalidateQueries({
          queryKey: queryKeys.notifications.all,
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.notifications.unreadCount,
        });
      });

      socket.on('disconnect', () => {
        setStatus('disconnected');
      });

      socket.io.on('reconnect_attempt', () => {
        setStatus('connecting');
      });

      socket.io.on('reconnect', () => {
        setStatus('connected');
        queryClient.invalidateQueries({
          queryKey: queryKeys.notifications.all,
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.notifications.unreadCount,
        });
      });

      socket.io.on('reconnect_failed', () => {
        setStatus('disconnected');
      });

      socket.on(
        'session:terminated',
        ({ reason }: { reason: SessionEndReason }) => {
          if (reason === 'ACCESS_REVOKED') {
            toast.error(i18n.t('common:toast.accessRevoked'));
          } else if (reason === 'ACCOUNT_CHANGED') {
            toast.info(i18n.t('common:toast.accountChanged'));
          }
          void endLocalSession();
        },
      );

      socket.on('notification:new', (notification: INotification) => {
        // Invalidate queries to refresh inbox & badge count.
        queryClient.invalidateQueries({
          queryKey: queryKeys.notifications.all,
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.notifications.unreadCount,
        });
        refreshListsFor(queryClient, notification);

        // Notify registered subscribers; desktop settings control popup display.
        notificationListenersRef.current.forEach((listener) => {
          try {
            listener(notification);
          } catch (e) {
            console.error('Error executing notification listener', e);
          }
        });
      });

      socket.on(
        'notification:unread_count',
        ({ unreadCount }: { unreadCount: number }) => {
          queryClient.setQueryData<number>(
            queryKeys.notifications.unreadCount,
            unreadCount,
          );
        },
      );

      socket.on('connect_error', async (err: Error) => {
        setStatus('disconnected');
        const msg = err?.message || '';
        if (
          msg.includes('jwt') ||
          msg.includes('expired') ||
          msg.includes('unauthorized') ||
          msg.includes('Authentication')
        ) {
          const newToken = await http.refreshToken();
          if (newToken && socketRef.current) {
            socketRef.current.auth = { token: newToken };
            socketRef.current.connect();
          }
        }
      });

      return () => {
        window.removeEventListener('online', reconnectWhenAvailable);
        document.removeEventListener('visibilitychange', reconnectWhenVisible);
        socket.off('connect');
        socket.off('disconnect');
        socket.off('notification:new');
        socket.off('notification:unread_count');
        socket.off('connect_error');
        socket.off('session:terminated');
        socket.io.off('reconnect_attempt');
        socket.io.off('reconnect');
        socket.io.off('reconnect_failed');

        if (socket.connected) {
          socket.disconnect();
        } else {
          // Defer disconnection if socket is still in handshake settle phase
          socket.once('connect', () => {
            socket.disconnect();
          });
          socket.once('connect_error', () => {
            socket.disconnect();
          });
        }
        socketRef.current = null;
      };
    } catch {
      setStatus('disconnected');
    }
  }, [isAuthenticated, userId, token, http, queryClient, endLocalSession]);

  const value = useMemo<WebSocketContextValue>(
    () => ({
      socket: socketRef.current,
      status,
      isConnected: status === 'connected',
      isConnecting: status === 'connecting',
      isDisconnected: status === 'disconnected',
      subscribeToNotifications,
    }),
    [status, subscribeToNotifications],
  );

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
};

export function useWebSocket(): WebSocketContextValue {
  return useContext(WebSocketContext);
}
