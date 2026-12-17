import { useTranslation } from '@jrs/client-core';
import { MagnifyingGlass, Plus } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';
import { Input } from '../../../../components/Input';
import type { AttendanceRoster } from '../../hooks/use-attendance-roster';

interface RosterToolbarProps {
  roster: AttendanceRoster;
  tab: 'members' | 'guests';
  onAddGuest: () => void;
}

export const RosterToolbar: React.FC<RosterToolbarProps> = ({
  roster,
  tab,
  onAddGuest,
}) => {
  const { t } = useTranslation();
  const { isEditable, isSaving, guests } = roster;

  if (tab === 'guests') {
    return (
      <div className="p-4 bg-surface-container-low flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-outline">
          {t('activities:roster.guestsRecorded', { count: guests.length })}
        </span>
        {isEditable && (
          <Button onClick={onAddGuest} disabled={isSaving}>
            <Plus size={16} weight="bold" />
            {t('attendance:guest.addGuest')}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 bg-surface-container-low flex flex-wrap items-center justify-between gap-2.5">
      <div className="relative min-w-[260px] flex-1 max-w-md">
        <MagnifyingGlass
          size={16}
          weight="bold"
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-outline"
        />
        <Input
          value={roster.memberSearch}
          onChange={(event) => roster.setMemberSearch(event.target.value)}
          placeholder={t('activities:roster.searchPlaceholder')}
          aria-label={t('activities:roster.searchPlaceholder')}
          className="pl-9 pr-9"
        />
        {roster.isSearching && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary-container border-t-transparent" />
        )}
      </div>

      {isEditable && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={roster.markAllPresent}
            disabled={isSaving || roster.bulkCount === 0}
          >
            {roster.bulkCount === undefined
              ? t('attendance:markAllPresent')
              : t('attendance:markShownPresent', { count: roster.bulkCount })}
          </Button>
          <Button
            variant="outline"
            onClick={roster.clearAll}
            disabled={isSaving || roster.bulkCount === 0}
          >
            {roster.bulkCount === undefined
              ? t('attendance:clearAll')
              : t('attendance:clearShown', { count: roster.bulkCount })}
          </Button>
        </div>
      )}
    </div>
  );
};
