import {
  useAllMembersQuery,
  useAuth,
  useTownContext,
  useTownsQuery,
  useTransferTownMutation,
  useTranslation,
} from '@jrs/client-core';
import { type ITown, type IUser, UserRole } from '@jrs/shared';
import {
  ArrowRight,
  ArrowsLeftRight,
  Info,
  Warning,
} from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { CustomSelect, UserAvatar } from '../../../components';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { ModalHeader } from '../../../components/ModalHeader';
import { QueryErrorNotice } from '../../../components/QueryErrorNotice';
import { RoleBadge } from '../../../components/RoleBadge';
import { Textarea } from '../../../components/Textarea';
import { useSubmitOnce } from '../../../hooks/use-submit-once';
import { formatCameroonPhone } from '../../../shared/formatting';
import {
  getMemberHomeTownId,
  getMemberPermissions,
} from '../utils/member-permissions.utils';

interface TransferMemberModalProps {
  /** Leave out to let the person choose a member of the active town. */
  member?: IUser;
  onClose: () => void;
}

/** Render only while open. Nothing is chosen in advance. */
export const TransferMemberModal: React.FC<TransferMemberModalProps> = ({
  member: givenMember,
  onClose,
}) => {
  const { t } = useTranslation(['members', 'transfers', 'common']);
  const { user } = useAuth();
  const { activeTownId } = useTownContext();
  const { data: towns = [] } = useTownsQuery();
  const transferTown = useTransferTownMutation();
  const { run, isRunning } = useSubmitOnce();
  const isTransferring = transferTown.isPending || isRunning;
  const membersQuery = useAllMembersQuery(
    { townId: activeTownId || undefined },
    { enabled: !givenMember },
  );

  const [memberId, setMemberId] = useState('');
  const [toTownId, setToTownId] = useState('');
  const [reason, setReason] = useState('');

  const eligibleMembers = (membersQuery.data?.items ?? []).filter(
    (candidate) => getMemberPermissions(user, candidate).canTransfer,
  );
  const member =
    givenMember ?? eligibleMembers.find((item) => item.id === memberId);
  const fromTownId = member ? getMemberHomeTownId(member) : activeTownId;
  const fromTown = towns.find((town) => town.id === fromTownId);
  const toTown = towns.find((town) => town.id === toTownId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!member || !toTownId) return;
    await run(async () => {
      try {
        await transferTown.mutateAsync({
          userId: member.id,
          dto: { toTownId, reason: reason.trim() || undefined },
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
      onClose={isTransferring ? undefined : onClose}
      closeOnBackdrop={false}
      closeOnEscape={!isTransferring}
      aria-labelledby="transfer-member-title"
      panelClassName="relative w-full max-w-2xl my-auto rounded-xl bg-white border border-surface-container-highest shadow-2xl flex flex-col"
    >
      <ModalHeader
        titleId="transfer-member-title"
        icon={ArrowsLeftRight}
        title={t('members:transferModal.title')}
        subtitle={t('members:transferModal.subtitle')}
        onClose={isTransferring ? undefined : onClose}
      />

      <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-5">
        {membersQuery.isError && (
          <QueryErrorNotice onRetry={() => membersQuery.refetch()} />
        )}
        {!givenMember && (
          <div className="flex flex-col gap-1.5">
            <RequiredLabel text={t('transfers:modal.selectMember')} />
            <CustomSelect
              options={eligibleMembers.map((item) => ({
                value: item.id,
                label: `${item.fullName} (${formatCameroonPhone(item.phoneNumber)})`,
              }))}
              value={memberId}
              onChange={setMemberId}
              searchable
              searchPlaceholder={t('members:transferModal.searchMember')}
              placeholder={t(
                membersQuery.isLoading
                  ? 'common:loading'
                  : 'transfers:modal.selectMemberPlaceholder',
              )}
            />
          </div>
        )}

        {member && (
          <div className="p-4 rounded-lg bg-surface-container-low/70 border border-surface-container-highest flex items-center gap-3.5">
            <UserAvatar
              name={member.fullName}
              avatarUrl={member.avatarUrl}
              size="md"
            />
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-on-surface truncate">
                {member.fullName}
              </span>
              <span className="flex items-center gap-2 mt-0.5 text-[11px] text-outline">
                <RoleBadge role={member.role} />
                {formatCameroonPhone(member.phoneNumber)}
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-[1fr_auto_1fr] gap-3 items-center">
          <TownCard
            label={t('members:transferModal.originHub')}
            town={fromTown}
            className="bg-warning-subtle border-warning-border"
          />
          <ArrowRight
            size={16}
            weight="bold"
            className="text-primary-container"
          />
          <TownCard
            label={t('members:transferModal.destinationHub')}
            town={toTown}
            className="bg-success-subtle border-secondary-container"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <RequiredLabel text={t('members:transferModal.destinationLabel')} />
          <CustomSelect
            options={towns
              .filter((town) => town.id !== fromTownId)
              .map((town) => ({
                value: town.id,
                label: `${town.name} (${town.code})`,
              }))}
            value={toTownId}
            onChange={setToTownId}
            placeholder={t('members:transferModal.choosePlaceholder')}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="transfer-reason"
            className="text-xs font-bold text-on-surface"
          >
            {t('members:transferModal.reasonLabel')}{' '}
            <span className="text-outline font-normal">
              {t('members:transferModal.optional')}
            </span>
          </label>
          <Textarea
            variant="default"
            id="transfer-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('members:transferModal.reasonPlaceholder')}
            rows={3}
          />
        </div>

        {member?.role === UserRole.PC && (
          <p
            role="alert"
            className="p-3.5 rounded-lg bg-warning-subtle border border-warning-border flex items-start gap-2.5 text-[11px] text-on-peach-container leading-relaxed"
          >
            <Warning
              size={16}
              weight="fill"
              className="text-[#b78103] shrink-0"
            />
            {t('members:transferModal.pcWarning', { name: member.fullName })}
          </p>
        )}

        <p className="p-3.5 rounded-lg bg-surface-container-low/60 border border-surface-container-highest flex items-start gap-2.5 text-[11px] text-on-surface-variant leading-relaxed">
          <Info size={16} weight="bold" className="text-outline shrink-0" />
          {t('members:transferModal.notice')}
        </p>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-container">
          <Button variant="outline" onClick={onClose} disabled={isTransferring}>
            {t('common:cancel')}
          </Button>
          <Button
            type="submit"
            loading={isTransferring}
            disabled={!member || !toTownId}
          >
            {t('members:transferModal.confirmTransfer')}
          </Button>
        </div>
      </form>
    </AppModal>
  );
};

function RequiredLabel({ text }: { text: string }) {
  return (
    <span className="text-xs font-bold text-on-surface">
      {text} <span className="text-error">*</span>
    </span>
  );
}

function TownCard({
  label,
  town,
  className,
}: {
  label: string;
  town?: ITown;
  className: string;
}) {
  return (
    <div
      className={`p-3.5 rounded-lg border flex flex-col gap-1 min-w-0 ${className}`}
    >
      <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
        {label}
      </span>
      <span className="text-xs font-black text-on-surface truncate">
        {town ? `${town.name} (${town.code})` : '—'}
      </span>
    </div>
  );
}
