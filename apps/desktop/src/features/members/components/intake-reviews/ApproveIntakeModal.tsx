import {
  useAuth,
  useReviewMemberMutation,
  useTownContext,
  useTranslation,
} from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import { Check, UserCheck } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { AppModal } from '../../../../components/AppModal';
import { Button } from '../../../../components/Button';
import { CustomSelect } from '../../../../components/CustomSelect';
import { FormErrorNotice } from '../../../../components/FormErrorNotice';
import { Input } from '../../../../components/Input';
import { ModalHeader } from '../../../../components/ModalHeader';
import { Switch } from '../../../../components/Switch';
import { useSubmitOnce } from '../../../../hooks/use-submit-once';
import { toInternationalCameroonPhone } from '../../../../shared/formatting';
import {
  getMemberFormError,
  toMemberFormValues,
} from '../../utils/member-form.utils';
import {
  canAssignIntakeTown,
  getMemberHomeTownId,
} from '../../utils/member-permissions.utils';
import { FormField, PersonFields } from '../MemberFormFields';

interface ApproveIntakeModalProps {
  applicant: IUser;
  onClose: () => void;
}

/** Corrects what an applicant sent in and adds them to the directory. */
export function ApproveIntakeModal({
  applicant,
  onClose,
}: ApproveIntakeModalProps): React.ReactElement {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { availableTowns } = useTownContext();
  const review = useReviewMemberMutation();
  const { run, isRunning } = useSubmitOnce();
  const isApproving = review.isPending || isRunning;

  const requestedTownId = getMemberHomeTownId(applicant);
  const towns = availableTowns.filter((town) =>
    canAssignIntakeTown(user, requestedTownId, town.id),
  );
  const [townId, setTownId] = useState(
    towns.some((town) => town.id === requestedTownId) ? requestedTownId : '',
  );
  const [values, setValues] = useState(() => toMemberFormValues(applicant));
  const [grantAppAccess, setGrantAppAccess] = useState(false);
  const [notes, setNotes] = useState('');
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem =
      getMemberFormError(values, true) ??
      (townId ? null : 'members:intake.errors.townRequired');
    setErrorKey(problem);
    if (problem) return;

    await run(async () => {
      try {
        await review.mutateAsync({
          memberId: applicant.id,
          dto: {
            action: 'APPROVE',
            fullName: values.fullName.trim(),
            gender: values.gender || undefined,
            dateOfBirth: values.dateOfBirth,
            phoneNumber: toInternationalCameroonPhone(values.phone) ?? '',
            // Empty removes the one they gave.
            email: values.email.trim(),
            homeTownId: townId,
            grantAppAccess,
            notes: notes.trim() || undefined,
          },
        });
        onClose();
      } catch {
        // HttpService displays the localized API error.
      }
    });
  };

  return (
    <AppModal
      isOpen
      onClose={isApproving ? undefined : onClose}
      closeOnBackdrop={false}
      closeOnEscape
      aria-labelledby="approve-intake-title"
      panelClassName="relative w-full max-w-[680px] my-auto bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden"
    >
      <ModalHeader
        titleId="approve-intake-title"
        icon={UserCheck}
        title={t('members:intake.editProfileTitle', {
          name: applicant.fullName,
        })}
        subtitle={t('members:intake.editProfileSubtitle')}
        onClose={isApproving ? undefined : onClose}
      />

      <form
        onSubmit={handleSubmit}
        className="p-6 flex flex-col gap-4 max-h-[calc(88vh-110px)] overflow-y-auto"
      >
        <FormErrorNotice message={errorKey && t(errorKey)} />

        <div className="grid grid-cols-2 gap-4 items-start">
          <PersonFields
            values={values}
            onChange={(change) => setValues((prev) => ({ ...prev, ...change }))}
          />
          <FormField
            label={t('members:intake.editTown')}
            htmlFor="intake-town"
            required
          >
            <CustomSelect
              id="intake-town"
              value={townId}
              onChange={setTownId}
              options={towns.map((town) => ({
                value: town.id,
                label: `${town.name} (${town.code})`,
              }))}
              variant="form"
              placeholder={t('members:intake.selectTownPlaceholder')}
            />
          </FormField>
        </div>

        <div className="p-3.5 rounded-lg border bg-surface-container-low border-surface-container-highest flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-on-surface">
              {t('members:intake.grantAccessTitle')}
            </p>
            <p className="text-[11px] text-outline mt-0.5 leading-relaxed">
              {t('members:intake.grantAccessDesc')}
            </p>
          </div>
          <Switch
            checked={grantAppAccess}
            onChange={setGrantAppAccess}
            label={t('members:intake.grantAccessTitle')}
          />
        </div>

        <FormField
          label={t('members:intake.reviewNotesLabel')}
          htmlFor="intake-notes"
        >
          <Input
            id="intake-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('members:intake.notesPlaceholder')}
          />
        </FormField>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-container">
          <Button variant="outline" onClick={onClose} disabled={isApproving}>
            {t('common:cancel')}
          </Button>
          <Button type="submit" loading={isApproving}>
            {!isApproving && <Check size={16} weight="bold" />}
            {t(
              isApproving
                ? 'members:intake.approving'
                : 'members:intake.confirmApprove',
            )}
          </Button>
        </div>
      </form>
    </AppModal>
  );
}
