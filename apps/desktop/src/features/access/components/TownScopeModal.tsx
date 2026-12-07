import { useTranslation } from '@jrs/client-core';
import type { ITown, IUser } from '@jrs/shared';
import {
  Check,
  CheckSquare,
  Globe,
  Lock,
  MagnifyingGlass,
  ShieldCheck,
  Square,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { UserAvatar } from '../../../components';
import { AppModal } from '../../../components/AppModal';
import { formatCameroonPhone } from '../../../shared/formatting';

interface TownScopeModalProps {
  isOpen: boolean;
  onClose: () => void;
  member: IUser | null;
  availableTowns: ITown[];
  onSaveScopes: (memberId: string, allowedTownIds: string[]) => Promise<void>;
}

export const TownScopeModal: React.FC<TownScopeModalProps> = ({
  isOpen,
  onClose,
  member,
  availableTowns,
  onSaveScopes,
}) => {
  const { t } = useTranslation(['access', 'common']);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (member) {
      setSelectedIds(member.account?.allowedReadTownIds || []);
      setSearchQuery('');
    }
  }, [member]);

  const homeTownId = member?.homeTownId;
  const homeTown = useMemo(() => {
    if (!homeTownId) return null;
    return (
      member?.homeTown ||
      availableTowns.find((town) => town.id === homeTownId) ||
      null
    );
  }, [member, homeTownId, availableTowns]);

  const externalTowns = useMemo(() => {
    return availableTowns.filter((town) => town.id !== homeTownId);
  }, [availableTowns, homeTownId]);

  const filteredExternalTowns = useMemo(() => {
    if (!searchQuery.trim()) return externalTowns;
    const q = searchQuery.toLowerCase().trim();
    return externalTowns.filter(
      (town) =>
        town.name.toLowerCase().includes(q) ||
        town.code.toLowerCase().includes(q),
    );
  }, [externalTowns, searchQuery]);

  if (!isOpen || !member) return null;

  const toggleTown = (townId: string) => {
    if (townId === homeTownId) return; // Protected: home town cannot be toggled
    setSelectedIds((prev) =>
      prev.includes(townId)
        ? prev.filter((id) => id !== townId)
        : [...prev, townId],
    );
  };

  const isAllFilteredSelected =
    filteredExternalTowns.length > 0 &&
    filteredExternalTowns.every((t) => selectedIds.includes(t.id));

  const toggleSelectAllFiltered = () => {
    if (isAllFilteredSelected) {
      const filteredSet = new Set(filteredExternalTowns.map((t) => t.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const newIds = new Set(selectedIds);
      for (const t of filteredExternalTowns) {
        newIds.add(t.id);
      }
      setSelectedIds(Array.from(newIds));
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // Ensure home town is excluded from external scopes array to prevent duplicate assignment
      const finalScopes = selectedIds.filter((id) => id !== homeTownId);
      await onSaveScopes(member.id, finalScopes);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      overlayClassName="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
      panelClassName="w-full max-w-2xl bg-white rounded-md border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
    >
      {/* Header */}
      <div className="p-6 border-b border-surface-container flex items-start justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center shrink-0">
            <Globe size={24} weight="duotone" />
          </div>
          <div>
            <h2 className="text-base font-bold text-on-surface">
              {t('access:modals.scopesTitle', 'Cross-Hub Read Scopes')}
            </h2>
            <p className="text-xs text-outline mt-0.5">
              {t('access:modals.scopesSubtitle', {
                name: member.fullName,
                defaultValue: `Configure read-only access for ${member.fullName} across external hub jurisdictions`,
              })}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface cursor-pointer"
        >
          <X size={16} />
        </button>
      </div>

      {/* Member Profile Strip */}
      <div className="px-6 py-3.5 bg-surface-container-low border-b border-surface-container-highest flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <UserAvatar
            avatarUrl={member.avatarUrl}
            name={member.fullName}
            size="md"
          />
          <div className="min-w-0">
            <div className="text-xs font-bold text-on-surface truncate">
              {member.fullName}
            </div>
            <div className="text-[11px] text-outline flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="font-semibold">{member.role}</span>
              <span>•</span>
              <span className="font-mono">
                {formatCameroonPhone(member.phoneNumber)}
              </span>
              <span>•</span>
              <span>Home Hub: {homeTown?.name ?? 'Assigned Base Hub'}</span>
            </div>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold bg-surface-container text-on-surface-variant border border-surface-container-highest shrink-0">
          {homeTown?.code ?? 'HUB'}
        </span>
      </div>

      {/* Scrollable Content Body */}
      <div className="p-6 flex flex-col gap-5 overflow-y-auto min-h-0">
        {/* Section 1: Assigned Base Hub (Protected & Pre-selected) */}
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-bold text-outline uppercase tracking-wider flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-brand-secondary" />
            {t(
              'access:scopes.baseJurisdiction',
              'Assigned Base Jurisdiction (Protected)',
            )}
          </span>

          {homeTown ? (
            <div className="p-3.5 rounded-lg border border-secondary-container bg-[#f4f9f5] flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-5 h-5 rounded-md bg-brand-secondary text-white flex items-center justify-center shrink-0 cursor-not-allowed shadow-2xs"
                  title={t(
                    'access:scopes.primaryProtectedTitle',
                    'Permanent primary assignment - protected against removal',
                  )}
                >
                  <Check size={12} weight="bold" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                    <span>{homeTown.name}</span>
                    <Lock size={12} className="text-brand-secondary" />
                  </div>
                  <div className="text-[11px] text-brand-secondary">
                    {t(
                      'access:scopes.primaryDesc',
                      'Primary assigned hub • Full member permissions • Protected against accidental removal',
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-brand-secondary-subtle text-success-text border border-secondary-container">
                  {t(
                    'access:scopes.primaryBaseLocked',
                    'Primary Base (Locked)',
                  )}
                </span>
                <span className="px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold bg-white text-on-surface-variant border border-secondary-container">
                  {homeTown.code}
                </span>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-lg border border-surface-container-highest bg-surface-container-low text-xs text-outline">
              {t(
                'access:scopes.noBaseTown',
                'No base town assigned to this user profile.',
              )}
            </div>
          )}
        </div>

        {/* Section 2: External Hub Read Scopes */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
              {t(
                'access:scopes.crossHubScopes',
                'Additional Cross-Hub Read Scopes',
              )}
            </span>
            {filteredExternalTowns.length > 0 && (
              <button
                type="button"
                onClick={toggleSelectAllFiltered}
                className="text-xs font-bold text-primary-container hover:underline cursor-pointer flex items-center gap-1.5"
              >
                {isAllFilteredSelected ? (
                  <>
                    <Square size={13} />
                    <span>
                      {t('access:modals.deselectAll', 'Deselect All')}
                    </span>
                  </>
                ) : (
                  <>
                    <CheckSquare size={13} weight="bold" />
                    <span>
                      {t('access:scopes.selectAllFiltered', {
                        count: filteredExternalTowns.length,
                        defaultValue: 'Select All Filtered ({{count}})',
                      })}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Hub Search Input */}
          <div className="relative flex items-center">
            <MagnifyingGlass
              size={15}
              className="absolute left-3 text-outline pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(
                'access:scopes.filterHubs',
                'Filter external hubs by name or hub code...',
              )}
              className="w-full pl-8.5 pr-8 py-1.5 rounded-lg bg-surface-container-low focus:bg-white border border-surface-container-highest focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 text-xs text-on-surface placeholder:text-outline transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 text-outline hover:text-on-surface p-0.5 rounded cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* External Hubs Checkbox List */}
          <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pr-1">
            {externalTowns.length === 0 ? (
              <p className="text-xs text-outline py-6 text-center">
                {t(
                  'access:scopes.noExternalHubs',
                  'No other external community hubs registered in the system.',
                )}
              </p>
            ) : filteredExternalTowns.length === 0 ? (
              <p className="text-xs text-outline py-6 text-center">
                {t('access:scopes.noHubMatch', {
                  search: searchQuery,
                  defaultValue: 'No external hubs match "{{search}}".',
                })}
              </p>
            ) : (
              filteredExternalTowns.map((town) => {
                const isChecked = selectedIds.includes(town.id);
                return (
                  <div
                    key={town.id}
                    onClick={() => toggleTown(town.id)}
                    className={`p-3 rounded-lg border flex items-center justify-between transition-all cursor-pointer ${
                      isChecked
                        ? 'bg-surface border-primary-container shadow-2xs'
                        : 'bg-white border-surface-container-highest hover:bg-surface-container-low'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors shrink-0 ${
                          isChecked
                            ? 'bg-primary-container border-primary-container text-white'
                            : 'border-border-strong bg-white'
                        }`}
                      >
                        {isChecked && <Check size={12} weight="bold" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-on-surface truncate">
                          {town.name}
                        </div>
                        <div className="text-[11px] text-outline">
                          {t(
                            'access:scopeModal.jurisdiction',
                            'External Hub Jurisdiction • Read-only activity & roster audit',
                          )}
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold bg-surface-container-low text-on-surface-variant border border-surface-container-highest shrink-0">
                      {town.code}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="p-4 bg-surface-container-low border-t border-surface-container-highest flex items-center justify-between shrink-0">
        <span className="text-xs text-outline font-medium">
          {t(
            'access:scopeModal.scopeGranted',
            '{{count}} external hub(s) granted read scope',
            { count: selectedIds.filter((id) => id !== homeTownId).length },
          )}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-md bg-white border border-surface-container-highest text-xs font-bold text-on-surface-variant hover:bg-surface-container cursor-pointer"
          >
            {t('common:cancel')}
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="px-5 py-2 rounded-md bg-primary-container hover:bg-brand-primary-hover text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50 cursor-pointer"
          >
            {isSaving
              ? t('common:loading')
              : t('access:modals.saveScopes', 'Save Scope Permissions')}
          </button>
        </div>
      </div>
    </AppModal>
  );
};
