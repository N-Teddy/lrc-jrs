import { useTranslation } from '@jrs/client-core';
import { AttendanceStatus, type IActivity } from '@jrs/shared';
import { Check, Clock, MapPin, Phone } from '@phosphor-icons/react';
import type React from 'react';
import { UserAvatar } from '../../../../components';
import { Button } from '../../../../components/Button';
import { formatTime } from '../../../../shared/dates';
import { formatCameroonPhone } from '../../../../shared/formatting';
import type { useAttendanceRoster } from '../../hooks/use-attendance-roster';

type RosterState = ReturnType<typeof useAttendanceRoster>;

interface MembersGridProps {
  activity: IActivity;
  roster: RosterState;
}

export const MembersGrid: React.FC<MembersGridProps> = ({
  activity,
  roster,
}) => {
  const { t, i18n } = useTranslation(['attendance', 'towns', 'common']);
  const isFrench = i18n.language?.startsWith('fr');
  const {
    filteredMembers,
    isMembersLoading,
    isAttendanceLoading,
    isAttendanceLocked,
    canWrite,
    isUnlocked,
    handleToggleMember,
  } = roster;

  return (
    <div className="p-4">
      {isMembersLoading || isAttendanceLoading ? (
        <div className="p-12 text-center text-xs text-outline animate-pulse">
          {t('activities:roster.loadingMembers', 'Loading member roster...')}
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="p-12 text-center text-xs text-outline">
          {t(
            'activities:roster.noMembers',
            'No members found matching your search.',
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4 gap-3.5">
          {filteredMembers.map(({ member, status, checkInTime }) => {
            const isPresent = status === AttendanceStatus.PRESENT;
            const hostTownId = activity.hostTownId || activity.townId;
            const participatingTownIds = activity.includedTownIds || [];
            const memberHomeTownId =
              member.homeTownId ||
              (member.homeTown as any)?._id ||
              (member.homeTown as any)?.id;
            const isOutsideHostTown =
              Boolean(memberHomeTownId) && memberHomeTownId !== hostTownId;
            const isParticipating =
              participatingTownIds.includes(memberHomeTownId);
            const isVisitor = isOutsideHostTown && !isParticipating;

            return (
              <div
                key={member.id}
                className={`p-3 rounded-lg border transition-all flex flex-col justify-between gap-2.5 shadow-2xs ${
                  isAttendanceLocked
                    ? 'bg-white border-surface-container-highest hover:border-border-strong hover:shadow-xs'
                    : isPresent
                      ? 'bg-[#f2f8f3] border-success-border ring-1 ring-brand-secondary/20'
                      : 'bg-white border-surface-container-highest hover:border-outline-variant'
                }`}
              >
                {/* Member Card Header */}
                <div className="flex items-start gap-2.5 min-w-0">
                  <UserAvatar
                    avatarUrl={member.avatarUrl}
                    name={member.fullName}
                    size="sm"
                    className={
                      isAttendanceLocked
                        ? 'bg-surface-container-low text-primary-container border-surface-container-highest'
                        : isPresent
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
                      <span className="text-[10px] font-semibold text-outline bg-surface-container-low px-1.5 py-0.2 rounded border border-surface-container-highest">
                        {member.role}
                      </span>
                      {isOutsideHostTown && (
                        <span
                          className="text-[9px] font-semibold px-1.5 py-0.2 rounded border border-peach-container bg-on-primary-container text-primary-container flex items-center gap-0.5 truncate max-w-[85px]"
                          title={`Hub: ${member.homeTown?.name || 'External Hub'}`}
                        >
                          <MapPin size={9} weight="fill" className="shrink-0" />
                          <span className="truncate">
                            {member.homeTown?.name || 'External'}
                          </span>
                        </span>
                      )}
                      {isVisitor && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-[#fceee9] text-primary-container border border-[#f7cdbf]">
                          {t('attendance:visitor', {
                            defaultValue: isFrench ? 'Visiteur' : 'Visitor',
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Attendance State & Action */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-surface-container-highest/60">
                  {isAttendanceLocked ? (
                    <>
                      <div className="flex items-center gap-1.5 text-[11px] text-on-surface-variant min-w-0">
                        {checkInTime ? (
                          <>
                            <Clock
                              size={12}
                              className="text-outline shrink-0"
                            />
                            <span className="font-mono text-[11px] text-on-surface-variant truncate">
                              {formatTime(checkInTime, {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </>
                        ) : (
                          <span className="text-[11px] text-outline truncate">
                            {isVisitor
                              ? t('attendance:visitor', {
                                  defaultValue: isFrench
                                    ? 'Visiteur'
                                    : 'Visitor',
                                })
                              : member.role || 'Member'}
                          </span>
                        )}
                      </div>

                      {member.phoneNumber ? (
                        <div className="flex items-center gap-1 text-[11px] text-outline font-mono shrink-0">
                          <Phone size={11} className="text-outline shrink-0" />
                          <span>{formatCameroonPhone(member.phoneNumber)}</span>
                        </div>
                      ) : (
                        <span className="text-[10px] font-medium text-outline bg-surface-container-low px-1.5 py-0.5 rounded border border-surface-container-highest">
                          {t('attendance:recorded', {
                            defaultValue: isFrench ? 'Enregistré' : 'Recorded',
                          })}
                        </span>
                      )}
                    </>
                  ) : !canWrite ? (
                    <>
                      <div className="text-[10px] text-outline truncate">
                        {isPresent && checkInTime ? (
                          <span className="text-brand-secondary font-mono font-semibold">
                            In:{' '}
                            {formatTime(checkInTime, {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        ) : isVisitor ? (
                          <span className="text-primary-container font-semibold text-[10px]">
                            {t('attendance:visitor', {
                              defaultValue: isFrench ? 'Visiteur' : 'Visitor',
                            })}
                          </span>
                        ) : (
                          <span className="text-outline">
                            {t('attendance:status.absent', {
                              defaultValue: isFrench ? 'Absent(e)' : 'Absent',
                            })}
                          </span>
                        )}
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 shadow-2xs ${
                          isPresent
                            ? 'bg-secondary-container text-success-text border border-success-border'
                            : isVisitor
                              ? 'bg-on-primary-container text-primary-container border border-peach-container'
                              : 'bg-surface-container-low text-outline border border-surface-container-highest'
                        }`}
                      >
                        {isPresent && <Check size={12} weight="bold" />}
                        <span>
                          {isPresent
                            ? t('attendance:status.present', {
                                defaultValue: isFrench
                                  ? 'Présent(e)'
                                  : 'Present',
                              })
                            : isVisitor
                              ? t('attendance:visitor', {
                                  defaultValue: isFrench
                                    ? 'Visiteur'
                                    : 'Visitor',
                                })
                              : t('attendance:status.absent', {
                                  defaultValue: isFrench
                                    ? 'Absent(e)'
                                    : 'Absent',
                                })}
                        </span>
                      </span>
                    </>
                  ) : (
                    <>
                      <div className="text-[10px] text-outline truncate">
                        {isPresent && checkInTime ? (
                          <span className="text-brand-secondary font-mono font-semibold">
                            In:{' '}
                            {formatTime(checkInTime, {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        ) : isVisitor ? (
                          <span className="text-primary-container font-semibold text-[10px]">
                            {t('attendance:visitor', {
                              defaultValue: isFrench ? 'Visiteur' : 'Visitor',
                            })}
                          </span>
                        ) : (
                          <span className="text-outline">
                            {t('attendance:status.absent', {
                              defaultValue: isFrench ? 'Absent(e)' : 'Absent',
                            })}
                          </span>
                        )}
                      </div>

                      <Button
                        variant="custom"
                        type="button"
                        disabled={!isUnlocked}
                        onClick={() => handleToggleMember(member, status)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-40 shadow-2xs ${
                          isPresent
                            ? 'bg-brand-secondary hover:bg-[#3d5b45] text-white shadow-xs'
                            : 'bg-surface-container-low hover:bg-surface-container text-on-surface-variant border border-surface-container-highest hover:border-primary-container'
                        }`}
                      >
                        {isPresent ? (
                          <>
                            <Check size={13} weight="bold" />
                            <span>
                              {t('attendance:status.present', {
                                defaultValue: isFrench
                                  ? 'Présent(e)'
                                  : 'Present',
                              })}
                            </span>
                          </>
                        ) : (
                          <span>
                            {isVisitor
                              ? t('attendance:recordPresent', {
                                  defaultValue: isFrench
                                    ? 'Enregistrer présent'
                                    : 'Record Present',
                                })
                              : t('attendance:markPresent', {
                                  defaultValue: isFrench
                                    ? 'Marquer présent'
                                    : 'Mark Present',
                                })}
                          </span>
                        )}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
