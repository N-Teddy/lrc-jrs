import { useMembersQuery, useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import {
  ChatCircleText,
  Check,
  CheckSquare,
  EnvelopeSimple,
  MagnifyingGlass,
  PaperPlaneTilt,
  Square,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { UserAvatar } from '../../../components';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { Input } from '../../../components/Input';
import { formatCameroonPhone } from '../../../shared/formatting';

interface BatchInviteModalProps {
  isOpen: boolean;
  onClose: () => void;
  offlineMembers?: IUser[];
  activeTownId?: string;
  onBatchInvite: (
    memberIds: string[],
    channel: 'whatsapp' | 'email',
  ) => Promise<{ succeeded: string[]; failed: string[] }>;
}

export const BatchInviteModal: React.FC<BatchInviteModalProps> = ({
  isOpen,
  onClose,
  offlineMembers = [],
  activeTownId,
  onBatchInvite,
}) => {
  const { t } = useTranslation(['access', 'common']);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [channel, setChannel] = useState<'whatsapp' | 'email'>('whatsapp');
  const [isSending, setIsSending] = useState(false);
  const [failedIds, setFailedIds] = useState<string[]>([]);
  const [succeededCount, setSucceededCount] = useState(0);

  // Debounce search input slightly (200ms) to mirror responsive member list tab search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);

  // Query offline members from server matching search, matching Member list tab architecture
  const queryParams = useMemo(
    () => ({
      townId: activeTownId && activeTownId !== 'all' ? activeTownId : undefined,
      hasAppAccess: false,
      search: debouncedSearch ? debouncedSearch : undefined,
      limit: 100,
    }),
    [activeTownId, debouncedSearch],
  );

  const { data: membersResponse, isLoading } = useMembersQuery(queryParams, {
    enabled: isOpen,
  });

  // Only approved members without app access are eligible for onboarding.
  const members = useMemo(() => {
    const raw =
      membersResponse?.items ??
      (!debouncedSearch && offlineMembers.length > 0 ? offlineMembers : []);
    return raw.filter(
      (member) =>
        !member.account?.hasAppAccess && member.intakeStatus === 'APPROVED',
    );
  }, [membersResponse?.items, debouncedSearch, offlineMembers]);

  if (!isOpen) return null;

  const toggleMember = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const isAllCurrentSelected =
    members.length > 0 && members.every((m) => selectedIds.includes(m.id));

  const toggleSelectAllCurrent = () => {
    if (isAllCurrentSelected) {
      const currentIds = new Set(members.map((m) => m.id));
      setSelectedIds((prev) => prev.filter((id) => !currentIds.has(id)));
    } else {
      const newIds = new Set(selectedIds);
      for (const m of members) {
        newIds.add(m.id);
      }
      setSelectedIds(Array.from(newIds));
    }
  };

  const handleSend = async () => {
    if (selectedIds.length === 0) return;
    setIsSending(true);
    setFailedIds([]);
    try {
      const result = await onBatchInvite(selectedIds, channel);
      setSucceededCount((count) => count + result.succeeded.length);
      setFailedIds(result.failed);
      setSelectedIds(result.failed);
      if (result.failed.length === 0) {
        setSearch('');
        setDebouncedSearch('');
        setSucceededCount(0);
        onClose();
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleClose = () => {
    setSearch('');
    setDebouncedSearch('');
    setSelectedIds([]);
    setFailedIds([]);
    setSucceededCount(0);
    onClose();
  };

  const totalMembersCount =
    membersResponse?.total ??
    (search.trim() ? members.length : offlineMembers.length);

  return (
    <AppModal
      isOpen={isOpen}
      onClose={handleClose}
      overlayClassName="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
      panelClassName="w-full max-w-3xl bg-white rounded-xl border border-surface-container-highest/80 shadow-2xl overflow-hidden flex flex-col h-[85vh] max-h-[780px]"
    >
      {/* Header */}
      <div className="p-6 pb-4 border-b border-surface-container flex items-start justify-between shrink-0 bg-gradient-to-r from-white via-white to-surface-container-low">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center shrink-0 shadow-2xs">
            <PaperPlaneTilt size={24} weight="duotone" />
          </div>
          <div>
            <h2 className="text-base font-bold text-on-surface">
              {t(
                'access:modals.batchInviteTitle',
                'Batch Onboard Community Members',
              )}
            </h2>
            <p className="text-xs text-outline mt-0.5">
              {t(
                'access:modals.batchInviteSubtitle',
                'Select offline members to grant platform access and dispatch temporary credentials',
              )}
            </p>
          </div>
        </div>
        <Button
          variant="custom"
          type="button"
          onClick={handleClose}
          className="w-8 h-8 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest/80 flex items-center justify-center text-outline hover:text-on-surface cursor-pointer transition-colors"
        >
          <X size={16} />
        </Button>
      </div>

      {failedIds.length > 0 && (
        <div
          role="status"
          className="mx-6 mt-4 rounded-md border border-error bg-error-container p-3 text-sm text-on-error-container"
        >
          {t('access:modals.batchInvitePartialFailure', {
            failed: failedIds.length,
            succeeded: succeededCount,
            names: failedIds
              .map((id) => members.find((member) => member.id === id)?.fullName)
              .filter(Boolean)
              .join(', '),
            defaultValue: `${succeededCount} invited; ${failedIds.length} failed. Retry: ${failedIds
              .map((id) => members.find((member) => member.id === id)?.fullName)
              .filter(Boolean)
              .join(', ')}`,
          })}
        </div>
      )}

      {/* Channel Selector */}
      <div className="px-6 py-3 bg-surface-container-low/70 border-b border-surface-container flex flex-col gap-2 shrink-0">
        <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
          {t('access:modals.selectChannel', 'Dispatch Channel')}
        </span>
        <div className="flex items-center gap-3">
          <Button
            variant="custom"
            type="button"
            onClick={() => setChannel('whatsapp')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md border text-xs font-bold transition-all cursor-pointer ${
              channel === 'whatsapp'
                ? 'bg-secondary-container text-success-text border-success-border shadow-xs'
                : 'bg-white text-outline border-surface-container-highest/80 hover:bg-surface-container'
            }`}
          >
            <ChatCircleText size={16} weight="fill" />
            <span>
              {t('access:modals.channelWhatsapp', 'WhatsApp Direct Message')}
            </span>
          </Button>
          <Button
            variant="custom"
            type="button"
            onClick={() => setChannel('email')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md border text-xs font-bold transition-all cursor-pointer ${
              channel === 'email'
                ? 'bg-on-primary-container text-primary-container border-peach-container shadow-xs'
                : 'bg-white text-outline border-surface-container-highest/80 hover:bg-surface-container'
            }`}
          >
            <EnvelopeSimple size={16} weight="fill" />
            <span>{t('access:modals.channelEmail', 'Email Address')}</span>
          </Button>
        </div>
      </div>

      {/* Search Bar & Batch Filter Controls */}
      <div className="px-6 pt-4 pb-2 flex flex-col gap-3 shrink-0">
        <div className="relative flex items-center">
          <MagnifyingGlass
            size={18}
            className="absolute left-3.5 text-outline pointer-events-none"
          />
          <Input
            variant="default"
            size="lg"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              'access:modals.searchMembersPlaceholder',
              'Search offline members by name, phone number, or hub...',
            )}
            className="pl-10 pr-10 sm:text-sm"
          />
          {search && (
            <Button
              variant="custom"
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-3 text-outline hover:text-on-surface p-1 rounded cursor-pointer transition-colors"
              title={t('common:clearSearch', 'Clear search')}
            >
              <X size={15} />
            </Button>
          )}
        </div>

        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-on-surface-variant">
            <span className="font-bold">
              {selectedIds.length} {t('common:selected', 'selected')}
            </span>
            <span className="text-[#b09e97]">•</span>
            <span className="text-outline">
              {isLoading ? (
                <span>
                  {t('access:modals.searching', 'Searching directory...')}
                </span>
              ) : (
                t('access:modals.offlineMembersCount', {
                  count: totalMembersCount,
                  defaultValue: '{{count}} offline members',
                })
              )}
            </span>
          </div>
          {members.length > 0 && (
            <Button
              variant="custom"
              type="button"
              onClick={toggleSelectAllCurrent}
              className="font-bold text-primary-container hover:underline cursor-pointer flex items-center gap-1.5"
            >
              {isAllCurrentSelected ? (
                <>
                  <Square size={13} />
                  <span>{t('access:modals.deselectAll', 'Deselect All')}</span>
                </>
              ) : (
                <>
                  <CheckSquare size={13} weight="bold" />
                  <span>
                    {t('access:modals.selectAllCount', {
                      count: members.length,
                      defaultValue: 'Select All ({{count}})',
                    })}
                  </span>
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Members Selection List */}
      <div className="px-6 py-2 flex-1 overflow-y-auto min-h-0">
        <div className="flex flex-col gap-2 min-h-[340px] pr-1">
          {isLoading && members.length === 0 ? (
            <div className="py-16 text-center text-xs text-outline flex flex-col items-center justify-center gap-2">
              <div className="w-5 h-5 border-2 border-primary-container/30 border-t-primary-container rounded-full animate-spin" />
              <span>
                {t('access:modals.searching', 'Searching directory...')}
              </span>
            </div>
          ) : members.length === 0 ? (
            <div className="py-16 text-center text-xs text-outline">
              {search.trim()
                ? t('access:modals.noMatchSearch', {
                    search,
                    defaultValue: 'No offline members match "{{search}}".',
                  })
                : t(
                    'access:modals.allMembersOnboarded',
                    'All members in this hub already have platform access credentials granted!',
                  )}
            </div>
          ) : (
            members.map((m) => {
              const isSelected = selectedIds.includes(m.id);
              return (
                <div
                  key={m.id}
                  onClick={() => toggleMember(m.id)}
                  className={`p-3 rounded-lg border flex items-center justify-between transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-surface border-primary-container shadow-2xs'
                      : 'bg-white border-[#f0eae7] hover:border-primary-container/40 hover:bg-surface-container-low/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0 ${
                        isSelected
                          ? 'bg-primary-container border-primary-container text-white'
                          : 'border-border-strong bg-white'
                      }`}
                    >
                      {isSelected && <Check size={11} weight="bold" />}
                    </div>
                    <UserAvatar
                      avatarUrl={m.avatarUrl}
                      name={m.fullName}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-on-surface truncate">
                        {m.fullName}
                      </div>
                      <div className="text-[11px] text-outline font-mono">
                        {formatCameroonPhone(m.phoneNumber)}
                      </div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold bg-surface-container-low text-on-surface-variant border border-surface-container-highest/70 shrink-0">
                    {m.homeTown?.code ?? 'HUB'}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="p-4 bg-surface-container-low/80 border-t border-surface-container flex items-center justify-between shrink-0">
        <span className="text-xs text-outline">
          {t('access:modals.codeExpires', 'Temporary code expires in 48h')}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="md"
            type="button"
            onClick={handleClose}
            className="border-surface-container-highest/80"
          >
            {t('common:cancel')}
          </Button>
          <Button
            variant="primary"
            size="md"
            type="button"
            disabled={isSending || selectedIds.length === 0}
            onClick={handleSend}
          >
            <PaperPlaneTilt size={15} weight="bold" />
            <span>
              {isSending
                ? 'Dispatching...'
                : `Dispatch ${selectedIds.length} Invites`}
            </span>
          </Button>
        </div>
      </div>
    </AppModal>
  );
};
