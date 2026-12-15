import { useTranslation } from '@jrs/client-core';
import { AttendanceStatus } from '@jrs/shared';
import { Clock, Phone, Trash } from '@phosphor-icons/react';
import type React from 'react';
import { UserAvatar } from '../../../../components';
import { Button } from '../../../../components/Button';
import { formatTime } from '../../../../shared/dates';
import { formatCameroonPhone } from '../../../../shared/formatting';
import type { useAttendanceRoster } from '../../hooks/use-attendance-roster';

type RosterState = ReturnType<typeof useAttendanceRoster>;

interface GuestsGridProps {
  roster: RosterState;
}

export const GuestsGrid: React.FC<GuestsGridProps> = ({ roster }) => {
  const { t, i18n } = useTranslation(['attendance', 'towns', 'common']);
  const isFrench = i18n.language?.startsWith('fr');
  const {
    displayedGuests,
    canWrite,
    isAttendanceLocked,
    isCancelled,
    isUnlocked,
    isEditable,
    handleRemoveGuest,
    handleSetGuestStatus,
  } = roster;

  return (
    <div className="p-4">
      {displayedGuests.length === 0 ? (
        <div className="p-12 text-center text-xs text-outline">
          {t('attendance:guest.noGuests', {
            defaultValue: isFrench
              ? 'Aucun invité enregistré pour le moment.'
              : 'No invited guests recorded yet.',
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4 gap-3.5">
          {displayedGuests.map((g) => (
            <div
              key={g.id}
              className="p-3 rounded-lg border bg-white border-surface-container-highest hover:border-border-strong hover:shadow-xs transition-all flex flex-col justify-between gap-2.5 shadow-2xs"
            >
              {/* Guest Card Header */}
              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <UserAvatar
                    name={g.guestInfo.fullName}
                    size="sm"
                    className="bg-surface-container-low text-primary-container border-surface-container-highest"
                  />

                  <div className="flex flex-col min-w-0 flex-1">
                    <span
                      className="font-bold text-xs text-on-surface truncate leading-tight"
                      title={g.guestInfo.fullName}
                    >
                      {g.guestInfo.fullName}
                    </span>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className="text-[10px] font-semibold text-outline bg-surface-container-low px-1.5 py-0.2 rounded border border-surface-container-highest">
                        {t('attendance:guest.badge', {
                          defaultValue: isFrench ? 'Invité' : 'Guest',
                        })}
                      </span>
                      {g.checkInTime && (
                        <span className="text-[10px] font-mono text-on-surface-variant bg-surface-container px-1.5 py-0.2 rounded flex items-center gap-1">
                          <Clock size={10} className="text-outline" />
                          <span>
                            {formatTime(g.checkInTime, {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {canWrite && !isAttendanceLocked && !isCancelled && (
                  <Button
                    variant="custom"
                    type="button"
                    onClick={() => handleRemoveGuest(g.id)}
                    disabled={!isUnlocked}
                    className="w-7 h-7 -mr-1 -mt-1 rounded-lg text-error hover:bg-error-container/60 flex items-center justify-center cursor-pointer transition-colors shrink-0 disabled:opacity-40"
                    title={isFrench ? 'Supprimer cet invité' : 'Remove guest'}
                  >
                    <Trash size={14} weight="bold" />
                  </Button>
                )}
              </div>

              {/* Guest Notes (if provided) */}
              {g.guestInfo.notes && (
                <div
                  className="text-[11px] text-on-surface-variant bg-surface-container-low/70 px-2.5 py-1.5 rounded border border-surface-container line-clamp-2 leading-relaxed"
                  title={g.guestInfo.notes}
                >
                  <span className="font-semibold text-outline">
                    {t('activities:roster.note', 'Note:')}
                  </span>
                  {g.guestInfo.notes}
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-2 py-1 rounded-sm text-[10px] font-bold ${
                    g.status === AttendanceStatus.PRESENT
                      ? 'bg-secondary-container text-success-text'
                      : 'bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  {t(`attendance:status.${g.status.toLowerCase()}`, {
                    defaultValue:
                      g.status === AttendanceStatus.PRESENT
                        ? isFrench
                          ? 'PrÃ©sent(e)'
                          : 'Present'
                        : isFrench
                          ? 'Absent(e)'
                          : 'Absent',
                  })}
                </span>
                {canWrite && !isAttendanceLocked && !isCancelled && (
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    onClick={() =>
                      handleSetGuestStatus(
                        g.id,
                        g.status === AttendanceStatus.PRESENT
                          ? AttendanceStatus.ABSENT
                          : AttendanceStatus.PRESENT,
                      )
                    }
                    disabled={!isUnlocked || !isEditable}
                  >
                    {g.status === AttendanceStatus.PRESENT
                      ? t('attendance:status.absent', {
                          defaultValue: isFrench ? 'Absent(e)' : 'Absent',
                        })
                      : t('attendance:status.present', {
                          defaultValue: isFrench ? 'PrÃ©sent(e)' : 'Present',
                        })}
                  </Button>
                )}
              </div>

              {/* Guest Card Footer */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-surface-container-highest/60">
                <div className="flex items-center gap-1.5 text-[11px] text-on-surface-variant min-w-0">
                  {g.checkInTime ? (
                    <>
                      <Clock size={12} className="text-outline shrink-0" />
                      <span className="font-mono text-[11px] text-on-surface-variant truncate">
                        {formatTime(g.checkInTime, {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </>
                  ) : (
                    <span className="text-[10px] font-medium text-outline bg-surface-container-low px-1.5 py-0.5 rounded border border-surface-container-highest">
                      {t('attendance:recorded', {
                        defaultValue: isFrench ? 'Enregistré' : 'Recorded',
                      })}
                    </span>
                  )}
                </div>

                {g.guestInfo.phoneNumber ? (
                  <div className="flex items-center gap-1 text-[11px] text-outline font-mono shrink-0">
                    <Phone size={11} className="text-outline shrink-0" />
                    <span>{formatCameroonPhone(g.guestInfo.phoneNumber)}</span>
                  </div>
                ) : (
                  <span className="text-[10px] text-outline italic">
                    {isFrench ? 'Pas de numéro' : 'No phone'}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
