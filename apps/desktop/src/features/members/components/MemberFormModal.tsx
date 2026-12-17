import {
  useAuth,
  useCreateMemberMutation,
  useTownContext,
  useTranslation,
  useUpdateMemberMutation,
  useUpdateMemberRoleMutation,
} from '@jrs/client-core';
import { AVATAR_UPLOAD, type IUser, UserRole } from '@jrs/shared';
import { IdentificationBadge, PencilSimple } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { FormErrorNotice } from '../../../components/FormErrorNotice';
import { ModalHeader } from '../../../components/ModalHeader';
import { useSubmitOnce } from '../../../hooks/use-submit-once';
import { toInternationalCameroonPhone } from '../../../shared/formatting';
import { PasswordField } from '../../auth/components/PasswordField';
import {
  getMemberChanges,
  getMemberFormError,
  isAvatarTooLarge,
  toMemberFormValues,
  withAvatar,
} from '../utils/member-form.utils';
import { canManageMemberRole } from '../utils/member-permissions.utils';
import { AvatarField } from './AvatarField';
import { MemberFormFields } from './MemberFormFields';

interface MemberFormModalProps {
  /** The member to edit. Leave out to register a new one in the active town. */
  member?: IUser;
  onClose: () => void;
}

/** Render only while open, so every opening starts from the saved values. */
export const MemberFormModal: React.FC<MemberFormModalProps> = ({
  member,
  onClose,
}) => {
  const { t } = useTranslation(['members', 'common']);
  const { user } = useAuth();
  const { activeTown, activeTownId } = useTownContext();
  const createMember = useCreateMemberMutation();
  const updateMember = useUpdateMemberMutation();
  const updateRole = useUpdateMemberRoleMutation();
  const { run, isRunning } = useSubmitOnce();

  const [initial] = useState(() => toMemberFormValues(member));
  const [values, setValues] = useState(initial);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [ownPassword, setOwnPassword] = useState('');

  const changes = getMemberChanges(initial, values);
  const hasProfileChanges = Object.keys(changes).length > 0 || Boolean(avatar);
  const isRoleChanged = values.role !== initial.role;
  // A PC changing another PC's phone or email confirms with their password.
  const needsOwnPassword =
    user?.role === UserRole.PC &&
    member?.role === UserRole.PC &&
    member.id !== user.id &&
    (changes.phoneNumber !== undefined || changes.email !== undefined);
  const canEditRole =
    user?.role === UserRole.AP && canManageMemberRole(user, member);
  const isSaving =
    isRunning ||
    createMember.isPending ||
    updateMember.isPending ||
    updateRole.isPending;

  const save = async () => {
    if (!member) {
      const dto = {
        fullName: values.fullName.trim(),
        gender: values.gender || undefined,
        dateOfBirth: values.dateOfBirth,
        integrationDate: values.integrationDate || undefined,
        phoneNumber: toInternationalCameroonPhone(values.phone) ?? '',
        email: values.email.trim() || undefined,
        preferredLanguage: values.preferredLanguage,
        homeTownId: activeTownId || undefined,
      };
      await createMember.mutateAsync(withAvatar(dto, avatar));
      return;
    }
    if (isRoleChanged) {
      await updateRole.mutateAsync({
        id: member.id,
        dto: { role: values.role },
      });
    }
    if (hasProfileChanges) {
      await updateMember.mutateAsync({
        id: member.id,
        dto: withAvatar(
          needsOwnPassword
            ? { ...changes, currentPassword: ownPassword }
            : changes,
          avatar,
        ),
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem =
      getMemberFormError(
        values,
        !member || changes.phoneNumber !== undefined,
      ) ??
      (needsOwnPassword && !ownPassword
        ? 'members:modal.errorOwnPasswordRequired'
        : null);
    setErrorKey(problem);
    if (problem) return;
    await run(async () => {
      try {
        await save();
        onClose();
      } catch {
        // HttpService displays the localized API error.
      }
    });
  };

  const handleAvatarChange = (file: File | null) => {
    if (file && isAvatarTooLarge(file)) {
      setErrorKey('members:modal.errorImageSize');
      return;
    }
    setErrorKey(null);
    setAvatar(file);
  };

  return (
    <AppModal
      isOpen
      onClose={isSaving ? undefined : onClose}
      closeOnBackdrop={false}
      closeOnEscape
      aria-labelledby="member-form-title"
      panelClassName="relative w-full max-w-[680px] my-auto bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden"
    >
      <ModalHeader
        titleId="member-form-title"
        icon={member ? PencilSimple : IdentificationBadge}
        title={
          member
            ? t('members:modal.editTitle')
            : t('members:modal.registerTitle')
        }
        subtitle={
          member
            ? t('members:modal.editSubtitle')
            : t('members:modal.registerSubtitle', { hub: activeTown?.name })
        }
        onClose={onClose}
      />

      <form
        onSubmit={handleSubmit}
        className="p-6 flex flex-col gap-4 max-h-[calc(88vh-110px)] overflow-y-auto"
      >
        <FormErrorNotice
          message={errorKey && t(errorKey, { max: AVATAR_UPLOAD.MAX_FILE_MB })}
        />
        <AvatarField
          file={avatar}
          onChange={handleAvatarChange}
          savedUrl={member?.avatarUrl}
          name={values.fullName}
        />
        <MemberFormFields
          values={values}
          onChange={(change) => setValues((prev) => ({ ...prev, ...change }))}
          canEditRole={canEditRole}
        />
        {needsOwnPassword && (
          <div className="flex flex-col gap-1.5">
            <PasswordField
              id="member-own-password"
              label={t('members:modal.ownPasswordLabel')}
              value={ownPassword}
              onChange={setOwnPassword}
              placeholder={t('members:modal.ownPasswordPlaceholder')}
              autoComplete="current-password"
              disabled={isSaving}
            />
            <p className="text-xs text-on-surface-variant">
              {t('members:modal.ownPasswordHint')}
            </p>
          </div>
        )}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-container">
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            {t('common:cancel')}
          </Button>
          <Button
            type="submit"
            loading={isSaving}
            disabled={Boolean(member) && !hasProfileChanges && !isRoleChanged}
          >
            {member
              ? t(
                  isSaving
                    ? 'members:modal.saving'
                    : 'members:modal.saveChanges',
                )
              : t(
                  isSaving
                    ? 'members:modal.submitting'
                    : 'members:registerMember',
                )}
          </Button>
        </div>
      </form>
    </AppModal>
  );
};
