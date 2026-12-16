import {
  toast,
  useTranslation,
  useUpdateMemberAccessMutation,
} from '@jrs/client-core';
import type { IUpdateMemberAccessDto, IUser } from '@jrs/shared';
import {
  Copy,
  type Icon,
  Key,
  LockKey,
  PaperPlaneTilt,
  Prohibit,
} from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { LanguageChoice } from '../../../components/ChoiceButtons';
import { ModalHeader } from '../../../components/ModalHeader';
import { formatCameroonPhone } from '../../../shared/formatting';

interface ManageAccessModalProps {
  member: IUser;
  onClose: () => void;
}

/** Render only while open. Closes once the chosen action is saved. */
export const ManageAccessModal: React.FC<ManageAccessModalProps> = ({
  member,
  onClose,
}) => {
  const { t } = useTranslation(['members', 'common']);
  const updateAccess = useUpdateMemberAccessMutation();
  const [preferredLanguage, setPreferredLanguage] = useState(
    member.preferredLanguage ?? 'fr',
  );

  const { hasAppAccess, isAccessRevoked } = member.account;
  const canReceiveCode = Boolean(member.isWhatsappVerified || member.email);
  const isSaving = updateAccess.isPending;

  const save = async (dto: IUpdateMemberAccessDto) => {
    try {
      await updateAccess.mutateAsync({ id: member.id, dto });
      onClose();
    } catch {
      // HttpService displays the localized API error.
    }
  };

  const languageChoice = (
    <LanguageChoice
      label={t('members:accessModal.preferredLanguage')}
      value={preferredLanguage}
      onChange={setPreferredLanguage}
    />
  );

  return (
    <AppModal
      isOpen
      onClose={isSaving ? undefined : onClose}
      closeOnEscape
      aria-labelledby="manage-access-title"
      panelClassName="relative w-full max-w-[728px] my-auto bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden"
    >
      <ModalHeader
        titleId="manage-access-title"
        icon={Key}
        title={t('members:accessModal.title')}
        subtitle={t('members:accessModal.subtitle', { name: member.fullName })}
        onClose={onClose}
      />

      <div className="p-6 flex flex-col gap-4">
        <AccountSummary member={member} />

        {!hasAppAccess && (
          <ActionCard
            icon={PaperPlaneTilt}
            title={t('members:accessModal.inviteToApp')}
            description={t('members:accessModal.inviteDesc')}
          >
            {languageChoice}
            {!canReceiveCode && (
              <p className="text-[11px] font-semibold text-error">
                {t('members:accessModal.noContactChannel')}
              </p>
            )}
            <Button
              loading={isSaving}
              disabled={!canReceiveCode}
              onClick={() => save({ hasAppAccess: true, preferredLanguage })}
            >
              {t('members:accessModal.sendInvitation')}
            </Button>
          </ActionCard>
        )}

        {hasAppAccess && member.isTemporaryPassword && !isAccessRevoked && (
          <ActionCard
            icon={LockKey}
            title={t('members:accessModal.resendTempPassword')}
            description={t('members:accessModal.resendDesc')}
          >
            {languageChoice}
            <Button
              loading={isSaving}
              onClick={() => save({ resendInvite: true, preferredLanguage })}
            >
              {t('members:accessModal.resendAction')}
            </Button>
          </ActionCard>
        )}

        {hasAppAccess && (
          <ActionCard
            icon={Prohibit}
            title={t('members:accessModal.suspendTitle')}
            description={t('members:accessModal.suspendDesc')}
          >
            <Button
              variant={isAccessRevoked ? 'primary' : 'danger'}
              loading={isSaving}
              onClick={() => save({ isAccessRevoked: !isAccessRevoked })}
            >
              {t(
                isAccessRevoked
                  ? 'members:accessModal.reactivateAction'
                  : 'members:accessModal.suspendAction',
              )}
            </Button>
          </ActionCard>
        )}
      </div>
    </AppModal>
  );
};

function ActionCard({
  icon: CardIcon,
  title,
  description,
  children,
}: {
  icon: Icon;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="p-4 rounded-lg bg-white border border-surface-container-highest flex flex-col gap-3 shadow-2xs">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-md bg-surface-container-low border border-surface-container-highest flex items-center justify-center text-primary-container shrink-0">
          <CardIcon size={20} weight="duotone" />
        </div>
        <div className="flex flex-col">
          <h3 className="text-xs font-bold text-on-surface">{title}</h3>
          <p className="text-[11px] text-on-surface-variant mt-0.5 leading-relaxed">
            {description}
          </p>
        </div>
      </div>
      {children}
    </section>
  );
}

function AccountSummary({ member }: { member: IUser }) {
  const { t } = useTranslation();
  const { hasAppAccess, isAccessRevoked } = member.account;
  const isActive = hasAppAccess && !isAccessRevoked;
  const status = isActive
    ? t('members:accessModal.active')
    : isAccessRevoked
      ? t('members:accessModal.suspended')
      : t('members:accessModal.noAppAccess');

  return (
    <section className="p-4 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-3">
      <div className="flex items-center justify-between pb-2 border-b border-surface-container-highest">
        <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
          {t('members:accessModal.accountStatus')}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm text-[11px] font-bold ${
            isActive
              ? 'bg-secondary-container text-success-text'
              : 'bg-error-container text-error'
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-current" />
          {status}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 text-xs">
        <CopyableDetail
          label={t('members:accessModal.loginIdentifier')}
          text={formatCameroonPhone(member.phoneNumber)}
          copyValue={member.phoneNumber}
        />
        <CopyableDetail
          label={t('members:accessModal.registeredEmail')}
          text={member.email ?? t('members:accessModal.none')}
          copyValue={member.email}
        />
      </div>
    </section>
  );
}

function CopyableDetail({
  label,
  text,
  copyValue,
}: {
  label: string;
  text: string;
  copyValue?: string;
}) {
  const { t } = useTranslation();
  const handleCopy = async (value: string) => {
    await navigator.clipboard.writeText(value);
    toast.success(t('common:copiedToClipboard'));
  };

  return (
    <div className="min-w-0">
      <span className="text-outline text-[11px] block">{label}</span>
      <div className="flex items-center gap-1.5 mt-0.5">
        <span className="font-bold text-on-surface truncate">{text}</span>
        {copyValue && (
          <Button
            variant="custom"
            onClick={() => handleCopy(copyValue)}
            title={t('common:copy')}
            className="p-1 rounded-sm text-outline hover:text-primary-container hover:bg-on-primary-container transition-colors cursor-pointer shrink-0"
          >
            <Copy size={13} weight="bold" />
          </Button>
        )}
      </div>
    </div>
  );
}
