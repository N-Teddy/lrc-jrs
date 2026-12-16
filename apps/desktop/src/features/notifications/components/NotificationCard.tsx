import {
  type INotification,
  useTownContext,
  useTranslation,
} from '@jrs/client-core';
import type { NotificationResourceType } from '@jrs/shared';
import {
  ArrowsLeftRight,
  Buildings,
  CalendarCheck,
  CaretRight,
  Check,
  CheckCircle,
  Clock,
  FileText,
  ShieldCheck,
  UserPlus,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';
import { formatRelativeTime } from '../../../shared/dates';
import { getNotificationText } from '../utils/notification.utils';

const LOOKS = {
  activity: {
    icon: CalendarCheck,
    colors: 'bg-[#fff5f0] text-primary-container border-peach-subtle',
  },
  attendance: {
    icon: CheckCircle,
    colors:
      'bg-brand-secondary-subtle text-success-text border-secondary-container',
  },
  member: {
    icon: UserPlus,
    colors: 'bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]',
  },
  transfer: {
    icon: ArrowsLeftRight,
    colors: 'bg-[#faf5ff] text-[#6b21a8] border-[#e9d5ff]',
  },
  security: {
    icon: ShieldCheck,
    colors: 'bg-[#fff8ea] text-[#9a6400] border-[#ffecbf]',
  },
  report: {
    icon: FileText,
    colors: 'bg-[#f0f9ff] text-[#0369a1] border-[#bae6fd]',
  },
};

const LOOK_OF: Record<NotificationResourceType, keyof typeof LOOKS> = {
  ACTIVITY: 'activity',
  ATTENDANCE: 'attendance',
  MEMBER: 'member',
  INTAKE: 'member',
  BIRTHDAY: 'member',
  TOWN_TRANSFER: 'transfer',
  ACCESS: 'security',
  SYSTEM: 'security',
  REPORT: 'report',
  DRIVE_FILE: 'report',
};

interface NotificationCardProps {
  item: INotification;
  /** Cuts long texts. For the bell. */
  compact?: boolean;
  onOpen: (item: INotification) => void;
  onMarkRead: (id: string) => void;
}

export function NotificationCard({
  item,
  compact = false,
  onOpen,
  onMarkRead,
}: NotificationCardProps): React.ReactElement {
  const { t } = useTranslation();
  const { availableTowns } = useTownContext();
  const { title, body } = getNotificationText(item, t);
  const look = LOOK_OF[item.resource?.entityType ?? 'SYSTEM'];
  const { icon: Icon, colors } = LOOKS[look];
  const townId = item.townId ?? item.resource?.townId;
  const town = availableTowns.find((candidate) => candidate.id === townId);

  return (
    <article
      className={`group relative overflow-hidden rounded-sm border p-3.5 transition-all ${
        item.read
          ? 'border-surface-container-highest bg-white hover:border-peach-border'
          : 'border-peach-border bg-[#fffaf7] shadow-xs hover:border-primary-container/50 hover:bg-white'
      }`}
    >
      {/* Covers the card, so the whole card opens and "mark read" stays a separate button. */}
      <button
        type="button"
        aria-label={`${title}. ${body}`}
        onClick={() => onOpen(item)}
        className="absolute inset-0 cursor-pointer rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-container/40"
      />
      {!item.read && (
        <div className="absolute inset-y-0 left-0 w-1 bg-primary-container" />
      )}

      <div className="pointer-events-none relative flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border ${colors}`}
        >
          <Icon size={18} weight="fill" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`rounded-sm border px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.12em] ${colors}`}
              >
                {t(`notifications:categories.${look}`)}
              </span>
              {town && (
                <span className="inline-flex items-center gap-1 rounded-sm bg-surface-container-low px-1.5 py-0.5 text-[10px] font-semibold text-outline">
                  <Buildings size={11} weight="bold" />
                  {town.name}
                </span>
              )}
            </div>
            <span className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-outline">
              <Clock size={12} weight="bold" />
              {formatRelativeTime(item.createdAt, t)}
            </span>
          </div>

          <h4
            className={`text-[13px] leading-snug text-on-surface ${
              item.read ? 'font-semibold' : 'font-bold'
            } ${compact ? 'line-clamp-1' : ''}`}
          >
            {title}
          </h4>
          <p
            className={`mt-1 text-xs leading-relaxed text-on-surface-variant ${
              compact ? 'line-clamp-2' : ''
            }`}
          >
            {body}
          </p>

          {(item.resource || !item.read) && (
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-surface-container pt-2">
              {item.resource && (
                <span className="flex items-center gap-1 text-[11px] font-bold text-primary-container group-hover:underline">
                  {t('notifications:viewDetails')}
                  <CaretRight size={12} weight="bold" />
                </span>
              )}
              {!item.read && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onMarkRead(item._id)}
                  className="pointer-events-auto ml-auto"
                >
                  <Check size={12} weight="bold" />
                  {t('notifications:markRead')}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export function NotificationSkeletons(): React.ReactElement {
  return (
    <div className="space-y-2">
      {[1, 2, 3].map((key) => (
        <div
          key={key}
          className="flex animate-pulse items-start gap-3 rounded-sm border border-surface-container-highest bg-white p-3.5"
        >
          <div className="h-10 w-10 shrink-0 rounded-sm bg-surface-container" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-1/4 rounded-sm bg-surface-container" />
            <div className="h-3 w-3/4 rounded-sm bg-surface-container-low" />
            <div className="h-3 w-1/3 rounded-sm bg-surface-container-low" />
          </div>
        </div>
      ))}
    </div>
  );
}
