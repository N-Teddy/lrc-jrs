import { useAuth, useTranslation } from '@jrs/client-core';
import type { IActivity } from '@jrs/shared';
import {
  Buildings,
  FloppyDisk,
  Lock,
  LockOpen,
  UserCheck,
  Users,
  XCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { Button } from '../../../components/Button';
import { SegmentedTabs } from '../../../components/SegmentedTabs';
import { formatDateTime } from '../../../shared/dates';
import { useAttendanceRoster } from '../hooks/use-attendance-roster';
import { AttendanceLockDialog } from './AttendanceLockDialog';
import { AddGuestModal } from './attendance-roster/AddGuestModal';
import { AttendanceLoadError } from './attendance-roster/AttendanceLoadError';
import { GuestsGrid } from './attendance-roster/GuestsGrid';
import { MembersGrid } from './attendance-roster/MembersGrid';
import { RosterToolbar } from './attendance-roster/RosterToolbar';
import { TurnoutStrip } from './attendance-roster/TurnoutStrip';

const BADGE = {
  baseClassName: 'px-2 py-0.5 rounded-full text-[10px] font-bold',
  activeClassName: 'bg-on-primary-container text-primary-container',
  inactiveClassName: 'bg-surface-container-highest text-on-surface-variant',
};

interface ActivityAttendanceRosterProps {
  activity: IActivity;
}

export const ActivityAttendanceRoster: React.FC<
  ActivityAttendanceRosterProps
> = ({ activity }) => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const roster = useAttendanceRoster(activity);
  const { isCancelled, isLocked, isEditable, isSaving, isDirty } = roster;
  const [tab, setTab] = useState<'members' | 'guests'>('members');
  const [isAddingGuest, setIsAddingGuest] = useState(false);
  const [isLockDialogOpen, setIsLockDialogOpen] = useState(false);

  return (
    <div className="flex flex-col gap-6 w-full animate-in fade-in duration-200">
      {isEditable && (
        <div className="flex items-center justify-end gap-2.5">
          {isDirty && (
            <span className="text-xs font-semibold text-primary-container">
              {t('activities:roster.unsaved')}
            </span>
          )}
          <Button
            variant="outline"
            onClick={() => setIsLockDialogOpen(true)}
            disabled={isSaving}
          >
            <Lock size={15} weight="bold" />
            {t('activities:roster.finalizeLock')}
          </Button>
          <Button
            onClick={() => void roster.save()}
            disabled={!isDirty}
            loading={isSaving}
          >
            <FloppyDisk size={16} weight="bold" />
            {t('attendance:markAttendance')}
          </Button>
        </div>
      )}

      {!roster.canManage && (
        <div className="p-3.5 bg-brand-secondary-subtle border border-secondary-container rounded-xl text-success-text flex items-center gap-2.5 text-xs">
          <Buildings
            size={18}
            weight="duotone"
            className="text-brand-secondary shrink-0"
          />
          <span>
            {t('activities:roster.readOnlyNotice', {
              town: activity.hostTown?.name ?? activity.town?.name ?? '',
            })}
          </span>
        </div>
      )}

      <TurnoutStrip totals={roster.totals} />

      {isCancelled && (
        <Notice
          icon={<XCircle size={22} weight="fill" />}
          title={t('activities:detail.cancelledNoticeTitle')}
          text={t('activities:detail.cancelledAttendanceNotice')}
          className="bg-error-container/40 border-peach-border text-error"
        />
      )}

      {!isCancelled && !roster.isStarted && (
        <Notice
          icon={<Lock size={20} weight="bold" />}
          title={t('attendance:notStartedTitle')}
          text={t('attendance:notStartedDesc', {
            date: formatDateTime(activity.startDate, {
              locale: i18n.language,
            }),
          })}
          className="bg-surface-container-low border-peach-container text-on-peach-container"
        />
      )}

      {isLocked && (
        <Notice
          icon={<Lock size={20} weight="bold" />}
          title={t('activities:roster.lockedTitle')}
          text={
            activity.attendanceLockedByName
              ? t('activities:roster.lockedBy', {
                  name: activity.attendanceLockedByName,
                })
              : t('activities:roster.lockedDesc')
          }
          className="bg-[#fffbf2] border-[#fde8bb] text-on-peach-container"
        >
          {user?.role === 'AP' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsLockDialogOpen(true)}
            >
              <LockOpen size={14} weight="bold" />
              {t('activities:roster.unlockAp')}
            </Button>
          )}
        </Notice>
      )}

      {roster.isError ? (
        <div className="bg-white rounded-sm border border-surface-container-highest shadow-xs">
          <AttendanceLoadError
            onRetry={roster.retry}
            isRetrying={roster.isRetrying}
          />
        </div>
      ) : roster.isLoading ? (
        <p className="p-12 text-center text-xs text-outline animate-pulse">
          {t('activities:roster.loadingMembers')}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex justify-center">
            <SegmentedTabs
              tabs={[
                {
                  id: 'members',
                  label: t('attendance:tabs.members'),
                  icon: Users,
                  activeIconWeight: 'bold',
                  inactiveIconWeight: 'regular',
                  badge: { ...BADGE, content: roster.visibleMembers.length },
                },
                {
                  id: 'guests',
                  label: t('attendance:tabs.guests'),
                  icon: UserCheck,
                  activeIconWeight: 'bold',
                  inactiveIconWeight: 'regular',
                  badge: { ...BADGE, content: roster.guests.length },
                },
              ]}
              activeId={tab}
              onChange={setTab}
              size="lg"
              containerClassName="inline-flex items-center border-surface-container-highest p-1.5 rounded-sm shadow-xs"
              inactiveClassName="text-on-surface-variant hover:text-on-surface hover:bg-white/50 border border-transparent"
            />
          </div>

          <div className="bg-white rounded-sm border border-surface-container-highest shadow-xs overflow-hidden">
            <RosterToolbar
              roster={roster}
              tab={tab}
              onAddGuest={() => setIsAddingGuest(true)}
            />
            {tab === 'members' ? (
              <MembersGrid activity={activity} roster={roster} />
            ) : (
              <GuestsGrid roster={roster} />
            )}
          </div>
        </div>
      )}

      {isAddingGuest && (
        <AddGuestModal
          onAdd={roster.addGuest}
          onClose={() => setIsAddingGuest(false)}
        />
      )}

      {isLockDialogOpen && (
        <AttendanceLockDialog
          activity={activity}
          isLocked={isLocked}
          onBeforeLock={isDirty ? roster.save : undefined}
          onClose={() => setIsLockDialogOpen(false)}
        />
      )}
    </div>
  );
};

interface NoticeProps {
  icon: React.ReactNode;
  title: string;
  text: string;
  className: string;
  children?: React.ReactNode;
}

const Notice: React.FC<NoticeProps> = ({
  icon,
  title,
  text,
  className,
  children,
}) => (
  <div
    className={`border rounded-xl p-4 flex items-center gap-3.5 flex-wrap shadow-2xs ${className}`}
  >
    <div className="shrink-0">{icon}</div>
    <div className="flex flex-col gap-0.5 flex-1 min-w-60">
      <h3 className="font-bold text-xs">{title}</h3>
      <p className="text-xs text-on-surface-variant">{text}</p>
    </div>
    {children}
  </div>
);
