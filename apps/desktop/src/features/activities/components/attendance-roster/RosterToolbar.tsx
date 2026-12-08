import { useTranslation } from '@jrs/client-core';
import { MagnifyingGlass, Plus } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';
import type { useAttendanceRoster } from '../../hooks/use-attendance-roster';

type RosterState = ReturnType<typeof useAttendanceRoster>;

interface RosterToolbarProps {
  roster: RosterState;
}

export const RosterToolbar: React.FC<RosterToolbarProps> = ({ roster }) => {
  const { t } = useTranslation(['attendance', 'towns', 'common']);
  const {
    activeTab,
    memberSearch,
    setMemberSearch,
    isSearchingGlobal,
    canWrite,
    isAttendanceLocked,
    isCancelled,
    handleMarkAllPresent,
    handleClearAll,
    isUnlocked,
    isFrench,
    displayedGuests,
    setIsAddGuestModalOpen,
  } = roster;

  return (
    <div className="p-4 bg-surface-container-low flex flex-wrap items-center justify-between gap-3">
      {activeTab === 'members' ? (
        <div className="flex flex-wrap items-center gap-2.5 w-full justify-between">
          <div className="relative min-w-[260px] flex-1 max-w-md">
            <MagnifyingGlass
              size={16}
              weight="bold"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-outline"
            />
            <input
              type="text"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder={t(
                'activities:roster.searchPlaceholder',
                'Search by name, phone, or region across all hubs...',
              )}
              className="h-10 w-full pl-9 pr-3.5 bg-white rounded-lg text-xs text-on-surface outline-none border border-surface-container-highest focus:border-primary-container"
            />
            {isSearchingGlobal && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary-container border-t-transparent" />
              </div>
            )}
          </div>

          {canWrite && !isAttendanceLocked && !isCancelled && (
            <div className="flex items-center gap-2">
              <Button
                variant="custom"
                type="button"
                onClick={handleMarkAllPresent}
                disabled={!isUnlocked}
                className="h-10 px-3.5 rounded-lg bg-white border border-surface-container-highest text-xs font-bold text-brand-secondary hover:bg-brand-secondary-subtle transition-colors cursor-pointer shrink-0 disabled:opacity-40"
              >
                {t('attendance:markAllPresent', {
                  defaultValue: isFrench ? 'Tous présents' : 'Mark All Present',
                })}
              </Button>

              <Button
                variant="custom"
                type="button"
                onClick={handleClearAll}
                disabled={!isUnlocked}
                className="h-10 px-3.5 rounded-lg bg-white border border-surface-container-highest text-xs font-bold text-outline hover:bg-surface-container transition-colors cursor-pointer shrink-0 disabled:opacity-40"
              >
                {t('attendance:clearAll', {
                  defaultValue: isFrench ? 'Tout effacer' : 'Clear All',
                })}
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center justify-between w-full">
          <span className="text-xs font-semibold text-outline">
            {displayedGuests.length === 1
              ? isFrench
                ? '1 invité enregistré'
                : '1 guest recorded'
              : isFrench
                ? `${displayedGuests.length} invités enregistrés`
                : `${displayedGuests.length} guests recorded`}
          </span>
          {canWrite && !isAttendanceLocked && !isCancelled && (
            <Button
              variant="custom"
              type="button"
              onClick={() => setIsAddGuestModalOpen(true)}
              disabled={!isUnlocked}
              className="h-10 px-4 rounded-lg bg-primary-container text-white font-bold text-xs shadow-xs hover:bg-brand-primary-hover transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Plus size={16} weight="bold" />
              <span>{t('attendance:guest.addGuest')}</span>
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
