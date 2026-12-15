import {
  toast,
  useAllMembersQuery,
  useAuth,
  useChangeTownPcMutation,
  useTownContext,
  useTownsQuery,
  useTranslation,
} from '@jrs/client-core';
import { type IUser, UserRole } from '@jrs/shared';
import {
  ArrowRight,
  ArrowsLeftRight,
  Check,
  Crown,
  MagnifyingGlass,
  Prohibit,
  Users,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  CustomSelect,
  type SelectOption,
  UserAvatar,
} from '../../../components';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { Input } from '../../../components/Input';
import { formatCameroonPhone } from '../../../shared/formatting';
import { calculateAge } from '../../members/utils/member-ui.utils';

interface ChangeTownPcModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetTownId?: string;
  targetOutgoingPc?: IUser | null;
  onSuccess?: () => void;
}

export const ChangeTownPcModal: React.FC<ChangeTownPcModalProps> = ({
  isOpen,
  onClose,
  targetTownId,
  targetOutgoingPc,
  onSuccess,
}) => {
  const { t } = useTranslation(['access', 'members', 'common']);
  const { user: currentUser } = useAuth();
  const { activeTownId } = useTownContext();

  const isAP = currentUser?.role === UserRole.AP;

  // Selected Town
  const [selectedTownId, setSelectedTownId] = useState<string>(
    targetTownId || activeTownId || '',
  );

  // Form State
  const [outgoingPcId, setOutgoingPcId] = useState<string>('');
  const [hasInitializedOutgoingPc, setHasInitializedOutgoingPc] =
    useState(false);
  const [newPcId, setNewPcId] = useState<string>('');
  const [candidateSearch, setCandidateSearch] = useState<string>('');
  const [disposition, setDisposition] = useState<
    'demote_to_member' | 'revoke_access'
  >('demote_to_member');

  // Queries
  const { data: towns = [] } = useTownsQuery();
  const changeTownPcMutation = useChangeTownPcMutation();

  // Query all members in selected town to find candidates & active PCs
  const {
    data: townMembersResponse,
    isSuccess: isTownMembersLoaded,
    isFetching: isTownMembersFetching,
  } = useAllMembersQuery(
    {
      townId: selectedTownId || undefined,
    },
    { enabled: !!selectedTownId },
  );

  const townMembers = useMemo(() => {
    return townMembersResponse?.items || [];
  }, [townMembersResponse]);

  // Current active PCs in selected town
  const activePcs = useMemo(() => {
    return townMembers.filter(
      (m) =>
        m.role === UserRole.PC && m.isActivePC && !m.account?.isAccessRevoked,
    );
  }, [townMembers]);

  // Eligible new PC candidates (Members in this town, aged 18-30, not already active PC)
  const candidateMembers = useMemo(() => {
    return townMembers.filter((m) => {
      if (m.role === UserRole.PC && m.isActivePC) return false;
      if (m.id === outgoingPcId) return false;
      const age = calculateAge(m.dateOfBirth);
      if (age !== null && (age < 18 || age > 30)) return false;
      return true;
    });
  }, [townMembers, outgoingPcId]);

  // Filter candidates by search term
  const filteredCandidates = useMemo(() => {
    if (!candidateSearch.trim()) return candidateMembers;
    const q = candidateSearch.toLowerCase().trim();
    return candidateMembers.filter((m) => {
      const nameMatch = m.fullName.toLowerCase().includes(q);
      const phoneMatch = m.phoneNumber?.toLowerCase().includes(q);
      return nameMatch || phoneMatch;
    });
  }, [candidateMembers, candidateSearch]);

  // Sync props when modal opens
  useEffect(() => {
    if (isOpen) {
      const town = targetTownId || activeTownId || (towns[0]?.id ?? '');
      setSelectedTownId(town);
      setOutgoingPcId(targetOutgoingPc?.id || '');
      setHasInitializedOutgoingPc(false);
      setNewPcId('');
      setCandidateSearch('');
      setDisposition('demote_to_member');
    }
  }, [isOpen, targetTownId, targetOutgoingPc, activeTownId, towns]);

  // Apply the default once after the selected town's PC list has loaded.
  useEffect(() => {
    if (
      !isOpen ||
      hasInitializedOutgoingPc ||
      !isTownMembersLoaded ||
      isTownMembersFetching
    ) {
      return;
    }

    if (targetOutgoingPc?.id) {
      setOutgoingPcId(targetOutgoingPc.id);
    } else if (activePcs.length === 1 && activePcs[0]) {
      setOutgoingPcId(activePcs[0].id);
    }
    setHasInitializedOutgoingPc(true);
  }, [
    activePcs,
    hasInitializedOutgoingPc,
    isOpen,
    isTownMembersFetching,
    isTownMembersLoaded,
    targetOutgoingPc?.id,
  ]);

  if (!isOpen) return null;

  const currentTown = towns.find((t) => t.id === selectedTownId);
  const outgoingMember = townMembers.find((m) => m.id === outgoingPcId);
  const newPcMember = townMembers.find((m) => m.id === newPcId);

  // Town Options
  const townOptions: SelectOption[] = towns.map((town) => ({
    value: town.id,
    label: `${town.name} (${town.code})`,
  }));

  // Outgoing PC Options
  const outgoingOptions: SelectOption[] = [
    {
      value: '',
      label: t(
        'access:modals.noOutgoingOption',
        'None / Appoint Additional PC (if town quota has room)',
      ),
    },
    ...activePcs.map((pc) => ({
      value: pc.id,
      label: `${pc.fullName} (${t('access:modals.activePcSuffix', 'Active PC')})`,
    })),
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTownId) {
      toast.error(
        t('access:modals.selectTownRequired', 'Please select a town hub.'),
      );
      return;
    }
    if (!newPcId) {
      toast.error(
        t(
          'access:modals.selectNewPcRequired',
          'Please select a member to promote to Program Coordinator (PC).',
        ),
      );
      return;
    }

    try {
      await changeTownPcMutation.mutateAsync({
        townId: selectedTownId,
        newPcUserId: newPcId,
        outgoingPcUserId: outgoingPcId || undefined,
        outgoingPcDisposition: outgoingPcId ? disposition : undefined,
      });
      onSuccess?.();
      onClose();
    } catch {
      // HttpService displays the localized API error.
    }
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      overlayClassName="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
      panelClassName="w-full max-w-2xl bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
    >
      {/* Header */}
      <div className="p-6 border-b border-surface-container flex items-start justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center shrink-0">
            <Crown size={24} weight="duotone" />
          </div>
          <div>
            <h2 className="text-base font-bold text-on-surface">
              {t('access:modals.title', 'Transition Town PC Leadership')}
            </h2>
            <p className="text-xs text-outline mt-0.5">
              {t(
                'access:modals.subtitle',
                "Appoint a new Program Coordinator and adjust the outgoing coordinator's permissions.",
              )}
            </p>
          </div>
        </div>
        <Button
          variant="custom"
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface cursor-pointer"
        >
          <X size={16} />
        </Button>
      </div>

      {/* Content Form */}
      <form
        onSubmit={handleSubmit}
        className="p-6 flex flex-col gap-5 overflow-y-auto min-h-0"
      >
        {/* Town Selection (if AP has multi-town oversight) */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="target-town-select"
            className="text-xs font-bold text-on-surface-variant"
          >
            {t('access:modals.fieldHub', 'Community Hub / Town')}
          </label>
          {isAP ? (
            <CustomSelect
              id="target-town-select"
              value={selectedTownId}
              onChange={(val) => {
                setSelectedTownId(val);
                setOutgoingPcId('');
                setHasInitializedOutgoingPc(false);
                setNewPcId('');
              }}
              options={townOptions}
              placeholder={t(
                'access:modals.selectHub',
                'Select community hub...',
              )}
              variant="form"
              size="sm"
              className="w-full"
            />
          ) : (
            <div className="p-2.5 rounded-lg bg-surface-container-low border border-surface-container-highest text-xs font-bold text-on-surface flex items-center justify-between">
              <span>
                {currentTown?.name ||
                  t('access:modals.currentTown', 'Current Town')}
              </span>
              <span className="font-mono text-[10px] text-outline">
                {currentTown?.code}
              </span>
            </div>
          )}
        </div>

        {/* 1. Outgoing PC Selection */}
        <div className="p-4 rounded-xl bg-surface-container-low border border-surface-container-highest flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-outline uppercase tracking-wider flex items-center gap-1.5">
              <ArrowsLeftRight size={14} className="text-primary-container" />
              {t(
                'access:modals.fieldOutgoingPc',
                'Outgoing Coordinator (Stepping Down)',
              )}
            </span>
            <span className="text-[11px] text-outline">
              {t('access:modals.activePcsCount', {
                count: activePcs.length,
                defaultValue: 'Active PCs: {{count}} / 2',
              })}
            </span>
          </div>

          {activePcs.length === 0 ? (
            <p className="text-xs text-outline italic py-1">
              {t(
                'access:pcModal.noActivePcs',
                'This town currently has no active Contact Persons. You can appoint one directly.',
              )}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              <CustomSelect
                id="outgoing-pc-select"
                value={outgoingPcId}
                onChange={(val) => setOutgoingPcId(val)}
                options={outgoingOptions}
                placeholder={t(
                  'access:modals.selectOutgoingPc',
                  'Select outgoing coordinator...',
                )}
                variant="form"
                size="sm"
                className="w-full"
              />

              {/* Disposition Radio Options */}
              {outgoingPcId && (
                <div className="flex flex-col gap-2 mt-2 pt-2 border-t border-surface-container-highest">
                  <span className="text-xs font-bold text-on-surface-variant">
                    Action for Outgoing PC ({outgoingMember?.fullName}):
                  </span>

                  <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-surface-container-highest bg-white hover:bg-surface transition-colors cursor-pointer">
                    <input
                      type="radio"
                      name="outgoing-disposition"
                      checked={disposition === 'demote_to_member'}
                      onChange={() => setDisposition('demote_to_member')}
                      className="mt-0.5 text-primary-container focus:ring-primary-container"
                    />
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                        <Users size={14} className="text-brand-secondary" />
                        {t(
                          'access:modals.dispositionDemote',
                          'Demote to Regular Member (Keep App Access)',
                        )}
                      </span>
                      <span className="text-[11px] text-outline mt-0.5">
                        {t(
                          'access:modals.dispositionDemoteDesc',
                          'Remains an active member of this town and keeps login credentials to browse activities.',
                        )}
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-surface-container-highest bg-white hover:bg-surface transition-colors cursor-pointer">
                    <input
                      type="radio"
                      name="outgoing-disposition"
                      checked={disposition === 'revoke_access'}
                      onChange={() => setDisposition('revoke_access')}
                      className="mt-0.5 text-error focus:ring-error"
                    />
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-error flex items-center gap-1.5">
                        <Prohibit size={14} />
                        {t(
                          'access:modals.dispositionRevoke',
                          'Revoke App Access Completely',
                        )}
                      </span>
                      <span className="text-[11px] text-outline mt-0.5">
                        {t(
                          'access:modals.dispositionRevokeDesc',
                          'Demotes to member and immediately suspends portal login access and invalidates tokens.',
                        )}
                      </span>
                    </div>
                  </label>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2. New PC Promotion (Redesigned with searchable candidate picker) */}
        <div className="p-4 rounded-xl bg-white border border-surface-container-highest shadow-2xs flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-outline uppercase tracking-wider flex items-center gap-1.5">
              <Crown size={14} className="text-primary-container" />
              {t(
                'access:modals.fieldNewPc',
                'New Program Coordinator (To Appoint)',
              )}
            </span>
            <span className="text-[10px] font-bold text-brand-secondary bg-brand-secondary-subtle px-2 py-0.5 rounded-sm border border-secondary-container">
              {t('access:modals.eligibleAge', 'Eligible Age: 18 - 30 yrs')}
            </span>
          </div>

          {/* Candidate Search Input */}
          <div className="relative flex items-center">
            <MagnifyingGlass
              size={15}
              className="absolute left-3 text-outline pointer-events-none"
            />
            <Input
              variant="custom"
              type="text"
              value={candidateSearch}
              onChange={(e) => setCandidateSearch(e.target.value)}
              placeholder={t(
                'access:modals.searchCandidates',
                'Search eligible members by name or phone...',
              )}
              className="w-full pl-8.5 pr-8 py-1.5 rounded-lg bg-surface-container-low focus:bg-white border border-surface-container-highest focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 text-xs text-on-surface placeholder:text-outline transition-all"
            />
            {candidateSearch && (
              <Button
                variant="custom"
                type="button"
                onClick={() => setCandidateSearch('')}
                className="absolute right-2.5 text-outline hover:text-on-surface p-0.5 rounded cursor-pointer"
              >
                <X size={13} />
              </Button>
            )}
          </div>

          {/* Candidate Selection List (inline, prevents dropdown overflow) */}
          <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1">
            {candidateMembers.length === 0 ? (
              <div className="py-6 text-center text-xs text-outline">
                {t(
                  'access:pcModal.noCandidates',
                  'No members aged 18-30 found in this hub eligible for promotion.',
                )}
              </div>
            ) : filteredCandidates.length === 0 ? (
              <div className="py-6 text-center text-xs text-outline">
                {t(
                  'access:pcModal.noMatch',
                  'No eligible candidates match "{{query}}".',
                  { query: candidateSearch },
                )}
              </div>
            ) : (
              filteredCandidates.map((member) => {
                const isSelected = newPcId === member.id;
                const age = calculateAge(member.dateOfBirth);
                return (
                  <div
                    key={member.id}
                    onClick={() => setNewPcId(member.id)}
                    className={`p-2.5 rounded-lg border flex items-center justify-between transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-surface border-primary-container shadow-2xs'
                        : 'bg-white border-surface-container-highest hover:bg-surface-container-low'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors shrink-0 ${
                          isSelected
                            ? 'bg-primary-container border-primary-container text-white'
                            : 'border-border-strong bg-white'
                        }`}
                      >
                        {isSelected && <Check size={10} weight="bold" />}
                      </div>
                      <UserAvatar
                        avatarUrl={member.avatarUrl}
                        name={member.fullName}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-on-surface truncate">
                          {member.fullName}
                        </div>
                        <div className="text-[11px] text-outline font-mono">
                          {formatCameroonPhone(member.phoneNumber)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-1.5 py-0.5 rounded-sm text-[10px] font-bold bg-brand-secondary-subtle text-success-text border border-secondary-container">
                        {age ? `${age} yrs` : '18-30'}
                      </span>
                      {member.account?.hasAppAccess && (
                        <span className="px-1.5 py-0.5 rounded-sm text-[10px] font-semibold bg-surface-container-low text-on-surface-variant border border-surface-container-highest">
                          {t('access:modals.appAccessBadge', 'App Access')}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Selected Candidate Summary Preview */}
          {newPcMember && (
            <div className="p-3 rounded-lg bg-surface border border-peach-container flex items-center justify-between text-xs mt-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <UserAvatar
                  avatarUrl={newPcMember.avatarUrl}
                  name={newPcMember.fullName}
                  size="sm"
                />
                <div className="min-w-0">
                  <span className="font-bold text-on-surface block truncate">
                    {newPcMember.fullName}
                  </span>
                  <span className="text-[11px] text-outline">
                    Age: {calculateAge(newPcMember.dateOfBirth) ?? '—'} • Phone:{' '}
                    {formatCameroonPhone(newPcMember.phoneNumber)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-secondary-container text-success-text">
                  {t('access:modals.selectedCandidate', 'Selected Candidate')}
                </span>
                <Button
                  variant="custom"
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setNewPcId('');
                  }}
                  className="p-1 rounded text-outline hover:text-error cursor-pointer"
                  title={t('common:clearSelection', 'Clear selection')}
                >
                  <X size={14} />
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Transition Summary Preview */}
        {newPcMember && (
          <div className="p-3.5 rounded-lg bg-surface border border-peach-container text-xs flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-on-surface-variant truncate">
                {outgoingMember ? outgoingMember.fullName : 'Additional PC'}
              </span>
              <ArrowRight
                size={14}
                className="text-primary-container shrink-0"
              />
              <span className="font-bold text-primary-container truncate">
                {newPcMember.fullName}
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-peach-container text-on-peach-container shrink-0">
              {disposition === 'revoke_access' && outgoingMember
                ? 'Access Revoked'
                : 'Member Kept'}
            </span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-container shrink-0">
          <Button
            variant="custom"
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-sm bg-surface-container-low hover:bg-surface-container border border-surface-container-highest text-xs font-bold text-on-surface-variant cursor-pointer"
          >
            {t('common:cancel')}
          </Button>
          <Button
            variant="primary"
            size="md"
            type="submit"
            disabled={changeTownPcMutation.isPending || !newPcId}
          >
            {changeTownPcMutation.isPending ? (
              <span>{t('common:loading')}</span>
            ) : (
              <>
                <Crown size={15} weight="bold" />
                <span>
                  {t('access:modals.transferLeadership', 'Transfer Leadership')}
                </span>
              </>
            )}
          </Button>
        </div>
      </form>
    </AppModal>
  );
};
