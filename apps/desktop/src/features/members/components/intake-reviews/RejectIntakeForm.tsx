import { useReviewMemberMutation, useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import { XCircle } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { Button } from '../../../../components/Button';
import { Input } from '../../../../components/Input';

interface RejectIntakeFormProps {
  applicant: IUser;
  onCancel: () => void;
}

/** Asks for a reason, then turns the applicant down. */
export function RejectIntakeForm({
  applicant,
  onCancel,
}: RejectIntakeFormProps): React.ReactElement {
  const { t } = useTranslation();
  const review = useReviewMemberMutation();
  const [notes, setNotes] = useState('');
  const title = t('members:intake.rejectHeader', { name: applicant.fullName });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await review.mutateAsync({
        memberId: applicant.id,
        dto: { action: 'REJECT', notes: notes.trim() || undefined },
      });
    } catch {
      // HttpService displays the localized API error.
    }
  };

  return (
    <form
      aria-label={title}
      onSubmit={handleSubmit}
      className="p-4 rounded-xl bg-error-container/40 border border-peach-border flex flex-col gap-3.5 animate-in fade-in slide-in-from-top-1 duration-150"
    >
      <p className="text-xs font-bold text-error flex items-center gap-1.5">
        <XCircle size={16} weight="fill" />
        {title}
      </p>
      <Input
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        aria-label={t('members:intake.rejectNotesPlaceholder')}
        placeholder={t('members:intake.rejectNotesPlaceholder')}
        className="bg-white"
      />
      <div className="flex items-center justify-end gap-2">
        <Button variant="outline" onClick={onCancel}>
          {t('common:cancel')}
        </Button>
        <Button type="submit" variant="danger" loading={review.isPending}>
          {t(
            review.isPending
              ? 'members:intake.rejecting'
              : 'members:intake.confirmRejection',
          )}
        </Button>
      </div>
    </form>
  );
}
