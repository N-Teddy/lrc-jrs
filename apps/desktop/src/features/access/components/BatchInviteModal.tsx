import {
  useAllMembersQuery,
  useTranslation,
  useUpdateMemberAccessMutation,
} from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import {
  Check,
  CheckSquare,
  PaperPlaneTilt,
  Square,
} from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { SearchInput, UserAvatar } from '../../../components';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { ModalHeader } from '../../../components/ModalHeader';
import { QueryErrorNotice } from '../../../components/QueryErrorNotice';
import { useDebouncedValue } from '../../../hooks/use-debounced-value';
import { formatCameroonPhone } from '../../../shared/formatting';

interface BatchInviteModalProps {
  townId?: string;
  onClose: () => void;
}

/** Gives app access to several members at once. Render only while open. */
export const BatchInviteModal: React.FC<BatchInviteModalProps> = ({
  townId,
  onClose,
}) => {
  const { t } = useTranslation(['access', 'common']);
  const [search, setSearch] = useState('');
  const searchQuery = useDebouncedValue(search.trim()) || undefined;
  // Kept whole, so a choice survives a new search.
  const [selected, setSelected] = useState<IUser[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [lastResult, setLastResult] = useState<{
    succeeded: number;
    failed: IUser[];
  } | null>(null);
  const updateAccess = useUpdateMemberAccessMutation();

  const { data, isLoading, isError, refetch } = useAllMembersQuery({
    townId,
    hasAppAccess: false,
    search: searchQuery,
  });
  const members = (data?.items ?? []).filter(
    (member) => member.intakeStatus === 'APPROVED',
  );
  const isSelected = (member: IUser) =>
    selected.some((item) => item.id === member.id);
  const areAllSelected = members.length > 0 && members.every(isSelected);

  const toggle = (member: IUser) =>
    setSelected(
      isSelected(member)
        ? selected.filter((item) => item.id !== member.id)
        : [...selected, member],
    );

  const toggleAll = () =>
    setSelected(
      areAllSelected
        ? selected.filter(
            (item) => !members.some((member) => member.id === item.id),
          )
        : [...selected, ...members.filter((member) => !isSelected(member))],
    );

  const handleSend = async () => {
    setIsSending(true);
    const failed: IUser[] = [];
    for (const member of selected) {
      try {
        await updateAccess.mutateAsync({
          id: member.id,
          dto: { hasAppAccess: true },
        });
      } catch {
        failed.push(member);
      }
    }
    setIsSending(false);
    if (failed.length === 0) {
      onClose();
      return;
    }
    setLastResult({ succeeded: selected.length - failed.length, failed });
    setSelected(failed);
  };

  return (
    <AppModal
      isOpen
      onClose={isSending ? undefined : onClose}
      aria-labelledby="batch-invite-title"
      panelClassName="w-full max-w-3xl bg-white rounded-xl border border-surface-container-highest/80 shadow-2xl overflow-hidden flex flex-col h-[85vh] max-h-[780px]"
    >
      <ModalHeader
        titleId="batch-invite-title"
        icon={PaperPlaneTilt}
        title={t('access:modals.batchInviteTitle')}
        subtitle={t('access:modals.batchInviteSubtitle')}
        onClose={onClose}
      />

      <div className="px-6 pt-4 pb-2 flex flex-col gap-3 shrink-0">
        {lastResult && (
          <div
            role="status"
            className="rounded-md border border-error bg-error-container p-3 text-xs text-on-error-container"
          >
            {t('access:modals.batchInvitePartialFailure', {
              succeeded: lastResult.succeeded,
              failed: lastResult.failed.length,
              names: lastResult.failed
                .map((member) => member.fullName)
                .join(', '),
            })}
          </div>
        )}
        {isError && <QueryErrorNotice onRetry={() => refetch()} />}
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder={t('access:modals.searchMembersPlaceholder')}
        />
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-on-surface-variant">
            <span className="font-bold">
              {t('access:modals.selectedCount', { count: selected.length })}
            </span>
            <span className="text-outline">
              •{' '}
              {isLoading
                ? t('access:modals.searching')
                : t('access:modals.offlineMembersCount', {
                    count: members.length,
                  })}
            </span>
          </div>
          {members.length > 0 && (
            <Button
              variant="custom"
              onClick={toggleAll}
              className="font-bold text-primary-container hover:underline cursor-pointer flex items-center gap-1.5"
            >
              {areAllSelected ? (
                <Square size={13} />
              ) : (
                <CheckSquare size={13} weight="bold" />
              )}
              <span>
                {areAllSelected
                  ? t('access:modals.deselectAll')
                  : t('access:modals.selectAllCount', {
                      count: members.length,
                    })}
              </span>
            </Button>
          )}
        </div>
      </div>

      <div className="px-6 py-2 flex-1 overflow-y-auto min-h-0 flex flex-col gap-2">
        {!isLoading && !isError && members.length === 0 && (
          <p className="py-16 text-center text-xs text-outline">
            {searchQuery
              ? t('access:modals.noMatchSearch', { search: searchQuery })
              : t('access:modals.allMembersOnboarded')}
          </p>
        )}
        {members.map((member) => (
          <InviteeRow
            key={member.id}
            member={member}
            isSelected={isSelected(member)}
            onToggle={() => toggle(member)}
          />
        ))}
      </div>

      <div className="p-4 bg-surface-container-low/80 border-t border-surface-container flex items-center justify-between shrink-0">
        <span className="text-xs text-outline">
          {t('access:modals.codeExpires')}
        </span>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={onClose} disabled={isSending}>
            {t('common:cancel')}
          </Button>
          <Button
            loading={isSending}
            disabled={selected.length === 0}
            onClick={handleSend}
          >
            {t('access:modals.sendInvites', { count: selected.length })}
          </Button>
        </div>
      </div>
    </AppModal>
  );
};

function InviteeRow({
  member,
  isSelected,
  onToggle,
}: {
  member: IUser;
  isSelected: boolean;
  onToggle: () => void;
}) {
  return (
    <Button
      variant="custom"
      role="checkbox"
      aria-checked={isSelected}
      onClick={onToggle}
      className={`w-full p-3 rounded-lg border flex items-center justify-between text-left transition-all cursor-pointer shrink-0 ${
        isSelected
          ? 'bg-surface border-primary-container shadow-2xs'
          : 'bg-white border-[#f0eae7] hover:border-primary-container/40 hover:bg-surface-container-low/50'
      }`}
    >
      <span className="flex items-center gap-3 min-w-0">
        <span
          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
            isSelected
              ? 'bg-primary-container border-primary-container text-white'
              : 'border-border-strong bg-white'
          }`}
        >
          {isSelected && <Check size={11} weight="bold" />}
        </span>
        <UserAvatar
          avatarUrl={member.avatarUrl}
          name={member.fullName}
          size="sm"
        />
        <span className="min-w-0">
          <span className="block text-xs font-bold text-on-surface truncate">
            {member.fullName}
          </span>
          <span className="block text-[11px] text-outline">
            {formatCameroonPhone(member.phoneNumber)}
          </span>
        </span>
      </span>
      <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-surface-container-low text-on-surface-variant border border-surface-container-highest/70 shrink-0">
        {member.homeTown?.code}
      </span>
    </Button>
  );
}
