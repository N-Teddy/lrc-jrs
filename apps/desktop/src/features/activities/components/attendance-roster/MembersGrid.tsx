import { useTranslation } from '@jrs/client-core';
import { AttendanceStatus, type IActivity } from '@jrs/shared';
import { Check, Clock, MapPin, Phone } from '@phosphor-icons/react';
import type React from 'react';
import { UserAvatar } from '../../../../components';
import { Button } from '../../../../components/Button';
import { formatTime } from '../../../../shared/dates';
import { formatCameroonPhone } from '../../../../shared/formatting';
import type { AttendanceRoster } from '../../hooks/use-attendance-roster';
import { PresenceLabel } from './PresenceLabel';

interface MembersGridProps {
  activity: IActivity;
  roster: AttendanceRoster;
}

export const MembersGrid: React.FC<MembersGridProps> = ({
  activity,
  roster,
}) => {
  const { t, i18n } = useTranslation();
  const { visibleMembers, isLocked, isEditable, isSaving, toggleMember } =
    roster;
  const hostTownId = activity.hostTownId || activity.townId;

  if (visibleMembers.length === 0) {
    return (
      <p className="p-12 text-center text-xs text-outline">
        {t('activities:roster.noMembers')}
      </p>
    );
  }

  return (
    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
      {visibleMembers.map((row) => {
        const { member, status, checkInTime } = row;
        const isPresent = status === AttendanceStatus.PRESENT;
        const isHighlighted = isPresent && !isLocked;
        const townId = member.homeTownId;
        const isFromOtherTown = Boolean(townId) && townId !== hostTownId;
        const isVisitor =
          isFromOtherTown && !activity.includedTownIds?.includes(townId);

        return (
          <div
            key={member.id}
            className={`p-3 rounded-lg border transition-all flex flex-col justify-between gap-2.5 shadow-2xs ${
              isHighlighted
                ? 'bg-[#f2f8f3] border-success-border ring-1 ring-brand-secondary/20'
                : 'bg-white border-surface-container-highest hover:border-outline-variant'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <UserAvatar
                avatarUrl={member.avatarUrl}
                name={member.fullName}
                size="sm"
                className={
                  isHighlighted
                    ? 'bg-secondary-container text-success-text border-success-border'
                    : 'bg-surface-container-low text-primary-container border-surface-container-highest'
                }
              />
              <div className="flex flex-col min-w-0 flex-1">
                <span
                  className="font-bold text-xs text-on-surface truncate leading-tight"
                  title={member.fullName}
                >
                  {member.fullName}
                </span>
                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                  <span className="text-[10px] font-semibold text-outline bg-surface-container-low px-1.5 py-0.5 rounded border border-surface-container-highest">
                    {member.role}
                  </span>
                  {isFromOtherTown && member.homeTown && (
                    <span
                      className="text-[9px] font-semibold px-1.5 py-0.5 rounded border border-peach-container bg-on-primary-container text-primary-container flex items-center gap-0.5 max-w-[85px]"
                      title={member.homeTown.name}
                    >
                      <MapPin size={9} weight="fill" className="shrink-0" />
                      <span className="truncate">{member.homeTown.name}</span>
                    </span>
                  )}
                  {isVisitor && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#fceee9] text-primary-container border border-[#f7cdbf]">
                      {t('attendance:visitor')}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-surface-container-highest/60">
              <span className="flex items-center gap-1.5 text-[11px] text-on-surface-variant font-mono min-w-0 truncate">
                {checkInTime && (
                  <>
                    <Clock size={12} className="text-outline shrink-0" />
                    {formatTime(checkInTime, {
                      locale: i18n.language,
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </>
                )}
              </span>

              {isEditable ? (
                <Button
                  variant="custom"
                  disabled={isSaving}
                  aria-pressed={isPresent}
                  onClick={() => toggleMember(row)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-40 shadow-2xs ${
                    isPresent
                      ? 'bg-brand-secondary hover:bg-[#3d5b45] text-white'
                      : 'bg-surface-container-low hover:bg-surface-container text-on-surface-variant border border-surface-container-highest hover:border-primary-container'
                  }`}
                >
                  {isPresent && <Check size={13} weight="bold" />}
                  {t(
                    isPresent
                      ? 'attendance:status.present'
                      : 'attendance:markPresent',
                  )}
                </Button>
              ) : isLocked && member.phoneNumber ? (
                <span className="flex items-center gap-1 text-[11px] text-outline font-mono shrink-0">
                  <Phone size={11} />
                  {formatCameroonPhone(member.phoneNumber)}
                </span>
              ) : (
                <PresenceLabel isPresent={isPresent} />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
