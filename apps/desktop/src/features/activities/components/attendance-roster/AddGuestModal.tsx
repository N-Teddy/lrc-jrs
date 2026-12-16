import { useTranslation } from '@jrs/client-core';
import type { IGuestInfo } from '@jrs/shared';
import { X } from '@phosphor-icons/react';
import type React from 'react';
import { useId, useState } from 'react';
import { AppModal } from '../../../../components';
import { Button } from '../../../../components/Button';
import { Input } from '../../../../components/Input';
import { Textarea } from '../../../../components/Textarea';
import { formatCameroonPhoneInput } from '../../../../shared/formatting';

interface AddGuestModalProps {
  /** Returns false when that name is already on the list. */
  onAdd: (guest: IGuestInfo) => boolean;
  onClose: () => void;
}

export const AddGuestModal: React.FC<AddGuestModalProps> = ({
  onAdd,
  onClose,
}) => {
  const { t } = useTranslation();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [isDuplicate, setIsDuplicate] = useState(false);
  const id = useId();
  const digits = phone.replace(/\D/g, '');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const added = onAdd({
      fullName: fullName.trim(),
      phoneNumber: digits ? `+237${digits}` : undefined,
      notes: notes.trim() || undefined,
    });
    if (added) onClose();
    else setIsDuplicate(true);
  };

  return (
    <AppModal
      isOpen
      onClose={onClose}
      closeOnBackdrop={false}
      closeOnEscape
      aria-labelledby={`${id}-title`}
    >
      <div className="px-6 py-5 flex items-center justify-between border-b border-surface-container bg-[#faf8f6]/50">
        <h3 id={`${id}-title`} className="font-bold text-base text-on-surface">
          {t('attendance:guest.addGuest')}
        </h3>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label={t('common:close')}
        >
          <X size={16} />
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4 text-xs">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-name`} className="font-bold text-on-surface">
            {t('attendance:guest.fullName')}{' '}
            <span className="text-primary-container">*</span>
          </label>
          <Input
            id={`${id}-name`}
            required
            value={fullName}
            onChange={(event) => {
              setFullName(event.target.value);
              setIsDuplicate(false);
            }}
            placeholder={t('activities:roster.guestNamePlaceholder')}
            className="h-10 px-3.5 bg-surface-container-low"
          />
          {isDuplicate && (
            <p role="alert" className="text-error">
              {t('attendance:duplicateGuestError')}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-phone`} className="font-bold text-on-surface">
            {t('attendance:guest.phone')}
          </label>
          <div className="flex items-center h-10 w-full bg-surface-container-low rounded-md border border-surface-container-highest focus-within:border-primary-container focus-within:bg-white transition-all overflow-hidden">
            <span className="px-3 border-r border-surface-container-highest font-bold text-on-surface-variant shrink-0 select-none">
              🇨🇲 +237
            </span>
            <Input
              variant="custom"
              id={`${id}-phone`}
              type="tel"
              value={phone}
              onChange={(event) =>
                setPhone(formatCameroonPhoneInput(event.target.value))
              }
              placeholder={t('activities:roster.guestPhonePlaceholder')}
              pattern="[0-9 ]{12}"
              title={t('activities:roster.phoneNineDigits')}
              className="flex-1 h-full px-3 font-mono"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-notes`} className="font-bold text-on-surface">
            {t('attendance:guest.notes')}
          </label>
          <Textarea
            id={`${id}-notes`}
            rows={2}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder={t('activities:roster.guestNotesPlaceholder')}
            className="bg-surface-container-low"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-surface-container">
          <Button variant="outline" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button type="submit" disabled={!fullName.trim()}>
            {t('attendance:guest.confirmAdd')}
          </Button>
        </div>
      </form>
    </AppModal>
  );
};
