import { useTranslation } from '@jrs/client-core';
import { AttendanceStatus } from '@jrs/shared';
import { Clock, Phone, Trash } from '@phosphor-icons/react';
import type React from 'react';
import { UserAvatar } from '../../../../components';
import { Button } from '../../../../components/Button';
import { formatTime } from '../../../../shared/dates';
import { formatCameroonPhone } from '../../../../shared/formatting';
import type { AttendanceRoster } from '../../hooks/use-attendance-roster';
import { PresenceLabel } from './PresenceLabel';

interface GuestsGridProps {
  roster: AttendanceRoster;
}

export const GuestsGrid: React.FC<GuestsGridProps> = ({ roster }) => {
  const { t, i18n } = useTranslation();
  const { guests, isEditable, isSaving, removeGuest, toggleGuest } = roster;

  if (guests.length === 0) {
    return (
      <p className="p-12 text-center text-xs text-outline">
        {t('attendance:guest.noGuests')}
      </p>
    );
  }

  return (
    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
      {guests.map((guest) => {
        const { fullName, phoneNumber, notes } = guest.guestInfo;
        const isPresent = guest.status === AttendanceStatus.PRESENT;

        return (
          <div
            key={guest.key}
            className="p-3 rounded-lg border bg-white border-surface-container-highest hover:border-border-strong hover:shadow-xs transition-all flex flex-col justify-between gap-2.5 shadow-2xs"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <UserAvatar
                name={fullName}
                size="sm"
                className="bg-surface-container-low text-primary-container border-surface-container-highest"
              />
              <div className="flex flex-col min-w-0 flex-1">
                <span
                  className="font-bold text-xs text-on-surface truncate leading-tight"
                  title={fullName}
                >
                  {fullName}
                </span>
                <span className="self-start mt-1 text-[10px] font-semibold text-outline bg-surface-container-low px-1.5 py-0.5 rounded border border-surface-container-highest">
                  {t('attendance:guest.badge')}
                </span>
              </div>
              {isEditable && (
                <Button
                  variant="custom"
                  onClick={() => removeGuest(guest.key)}
                  disabled={isSaving}
                  className="w-7 h-7 -mr-1 -mt-1 rounded-lg text-error hover:bg-error-container/60 flex items-center justify-center cursor-pointer transition-colors shrink-0 disabled:opacity-40"
                  aria-label={t('attendance:guest.remove')}
                  title={t('attendance:guest.remove')}
                >
                  <Trash size={14} weight="bold" />
                </Button>
              )}
            </div>

            {notes && (
              <p
                className="text-[11px] text-on-surface-variant bg-surface-container-low/70 px-2.5 py-1.5 rounded border border-surface-container line-clamp-2 leading-relaxed"
                title={notes}
              >
                <span className="font-semibold text-outline">
                  {t('activities:roster.note')}
                </span>{' '}
                {notes}
              </p>
            )}

            <div className="flex items-center justify-between gap-2">
              <PresenceLabel isPresent={isPresent} />
              {isEditable && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isSaving}
                  onClick={() => toggleGuest(guest)}
                >
                  {t(
                    isPresent
                      ? 'attendance:markAbsent'
                      : 'attendance:markPresent',
                  )}
                </Button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-surface-container-highest/60 text-[11px] text-on-surface-variant font-mono">
              <span className="flex items-center gap-1.5">
                {guest.checkInTime && (
                  <>
                    <Clock size={12} className="text-outline" />
                    {formatTime(guest.checkInTime, {
                      locale: i18n.language,
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </>
                )}
              </span>
              {phoneNumber && (
                <span className="flex items-center gap-1 text-outline">
                  <Phone size={11} />
                  {formatCameroonPhone(phoneNumber)}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
