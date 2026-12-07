import { useTranslation } from '@jrs/client-core';
import { X } from '@phosphor-icons/react';
import type React from 'react';
import type { useAttendanceRoster } from '../../hooks/use-attendance-roster';

type RosterState = ReturnType<typeof useAttendanceRoster>;

interface AddGuestModalProps {
  roster: RosterState;
}

export const AddGuestModal: React.FC<AddGuestModalProps> = ({ roster }) => {
  const { t } = useTranslation(['attendance', 'towns', 'common']);
  const {
    setIsAddGuestModalOpen,
    handleAddGuest,
    guestName,
    setGuestName,
    guestPhone,
    handleGuestPhoneChange,
    guestNotes,
    setGuestNotes,
  } = roster;

  return (
    <div className="fixed inset-0 z-50 bg-text-primary/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-md border border-surface-container-highest shadow-2xl max-w-md w-full overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        <div className="px-6 py-5 flex items-center justify-between border-b border-surface-container bg-[#faf8f6]/50">
          <h3 className="font-bold text-base text-on-surface">
            {t('attendance:guest.addGuest')}
          </h3>
          <button
            type="button"
            onClick={() => setIsAddGuestModalOpen(false)}
            className="w-8 h-8 rounded-lg bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-outline hover:text-on-surface transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form
          onSubmit={handleAddGuest}
          className="p-6 flex flex-col gap-4 text-xs"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="guest-fullname-input"
              className="font-bold text-on-surface"
            >
              {t('attendance:guest.fullName')}{' '}
              <span className="text-primary-container">*</span>
            </label>
            <input
              id="guest-fullname-input"
              type="text"
              required
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder={t(
                'activities:roster.guestNamePlaceholder',
                'e.g. Marie Claire Fotso',
              )}
              className="w-full h-10 px-3.5 bg-surface-container-low focus:bg-white text-xs rounded-lg border border-surface-container-highest focus:border-primary-container outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="guest-phone-input"
                className="font-bold text-on-surface"
              >
                {t('attendance:guest.phoneNumber')}
              </label>
              <span className="text-[10px] text-outline font-mono">
                {guestPhone.replace(/\D/g, '').length}/9 digits
              </span>
            </div>
            <div className="flex items-center h-10 w-full bg-surface-container-low rounded-md border border-surface-container-highest focus-within:border-primary-container focus-within:bg-white transition-all overflow-hidden">
              <div className="flex items-center gap-1 pl-3 pr-2 border-r border-surface-container-highest bg-surface-container/60 shrink-0 select-none">
                <span className="text-xs font-bold text-on-surface-variant">
                  🇨🇲 +237
                </span>
              </div>
              <input
                id="guest-phone-input"
                type="tel"
                value={guestPhone}
                onChange={handleGuestPhoneChange}
                placeholder={t(
                  'activities:roster.guestPhonePlaceholder',
                  '6xx xx xx xx',
                )}
                maxLength={14}
                className="flex-1 h-full px-3 text-xs text-on-surface outline-none bg-transparent font-mono"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="guest-notes-input"
              className="font-bold text-on-surface"
            >
              {t('attendance:guest.notes')}
            </label>
            <textarea
              id="guest-notes-input"
              rows={2}
              value={guestNotes}
              onChange={(e) => setGuestNotes(e.target.value)}
              placeholder={t(
                'activities:roster.guestNotesPlaceholder',
                'Invited by, visitor background...',
              )}
              className="w-full p-3 bg-surface-container-low focus:bg-white text-xs rounded-lg border border-surface-container-highest focus:border-primary-container outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-surface-container">
            <button
              type="button"
              onClick={() => setIsAddGuestModalOpen(false)}
              className="px-4 py-2 rounded-lg bg-white border border-surface-container-highest text-on-surface-variant font-bold text-xs hover:bg-surface-container-low cursor-pointer"
            >
              {t('common:cancel')}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-primary-container hover:bg-brand-primary-hover text-white font-bold text-xs shadow-xs cursor-pointer"
            >
              {t('attendance:guest.confirmAdd')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
