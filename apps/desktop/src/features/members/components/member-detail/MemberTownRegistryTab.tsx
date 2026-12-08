import { useTranslation } from '@jrs/client-core';
import type { ITown, IUser } from '@jrs/shared';
import {
  ArrowRight,
  ArrowsLeftRight,
  Buildings,
  Certificate,
  CheckCircle,
  ShieldCheck,
  Sparkle,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';
import { formatDate } from '../../../../shared/dates';

interface MemberTownRegistryTabProps {
  member: IUser;
  townsMap: Map<string, ITown>;
  activeTown?: ITown | null;
  canManageMember: boolean;
  onTransferHub: () => void;
}

export const MemberTownRegistryTab: React.FC<MemberTownRegistryTabProps> = ({
  member,
  townsMap,
  activeTown,
  canManageMember,
  onTransferHub,
}) => {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-200">
      {/* Official Hub Registry Passport Header Card */}
      <div className="relative bg-gradient-to-br from-white via-[#fffaf7] to-white rounded-xl border-2 border-peach-container/70 p-6 sm:p-8 shadow-sm overflow-hidden flex flex-col gap-6">
        {/* Background Subtle Watermark */}
        <div className="absolute -right-8 -bottom-8 pointer-events-none opacity-[0.04] text-primary-container">
          <Certificate size={220} weight="fill" />
        </div>

        {/* Passport Top Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-surface-container relative z-10">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center shrink-0 shadow-2xs">
              <Certificate size={24} weight="duotone" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-on-surface tracking-tight">
                  {t(
                    'members:registry.title',
                    'Official Hub Registry & Passport',
                  )}
                </h3>
                <span className="px-2.5 py-0.5 rounded-sm text-[10px] font-black uppercase tracking-wider bg-peach-container/60 text-on-peach-container border border-peach-border-strong/50">
                  {t('members:registry.indexBadge', 'Registry Index')}
                </span>
              </div>
              <p className="text-xs text-outline mt-0.5">
                {t(
                  'members:registry.desc',
                  'Official administrative jurisdiction and inter-city relocation ledger across Cameroon.',
                )}
              </p>
            </div>
          </div>

          {canManageMember && (
            <Button
              variant="custom"
              type="button"
              onClick={() => onTransferHub()}
              className="px-4 py-2.5 rounded-md bg-primary-container hover:bg-[#9c421f] text-white text-xs font-bold transition-all flex items-center gap-2 shadow-2xs cursor-pointer self-start sm:self-auto shrink-0"
            >
              <ArrowsLeftRight size={16} weight="bold" />
              <span>{t('members:detail.transferHub')}</span>
            </Button>
          )}
        </div>

        {/* Official Dual Pillars: Origin Hub -> Current Resident Hub */}
        <div className="grid grid-cols-1 lg:grid-cols-7 gap-4 items-center relative z-10">
          {/* Pillar 1: Origin Hub (3 cols) */}
          <div className="lg:col-span-3 p-5 rounded-lg bg-white border border-peach-container shadow-2xs flex flex-col justify-between gap-3 relative overflow-hidden group">
            <div className="absolute top-0 left-0 right-0 h-1 bg-primary-container" />
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[10px] font-black uppercase tracking-wider bg-on-primary-container text-on-peach-container border border-peach-container">
                <Sparkle
                  size={12}
                  weight="fill"
                  className="text-primary-container"
                />
                {t('members:registry.originHub', 'Origin Hub')}
              </span>
              <span className="text-sm font-mono font-black text-primary-container bg-on-primary-container px-2.5 py-0.5 rounded-sm border border-peach-container">
                {member.transferHistory && member.transferHistory.length > 0
                  ? townsMap.get(member.transferHistory[0].fromTownId)?.code ||
                    'HUB'
                  : (member.homeTown?.code ?? activeTown?.code ?? 'HUB')}
              </span>
            </div>

            <div>
              <h4 className="text-xl font-black text-on-surface tracking-tight">
                {member.transferHistory && member.transferHistory.length > 0
                  ? townsMap.get(member.transferHistory[0].fromTownId)?.name ||
                    t('members:registry.originHub', 'Origin Hub')
                  : (member.homeTown?.name ??
                    activeTown?.name ??
                    t('members:registry.originHub', 'Origin Hub'))}
              </h4>
              <div className="flex items-center gap-1.5 text-xs text-outline mt-1">
                <ShieldCheck size={14} className="text-primary-container" />
                <span>
                  {t(
                    'members:registry.inception',
                    'Original Community Inception',
                  )}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-surface-container flex items-center justify-between text-[11px] text-on-surface-variant">
              <span className="font-medium">
                {t('members:registry.inscribedOn', 'Inscribed On:')}
              </span>
              <span className="font-bold text-on-surface">
                {member.createdAt
                  ? formatDate(member.createdAt, { locale: 'en-GB' })
                  : t('members:registry.initialRoll', 'Initial Roll')}
              </span>
            </div>
          </div>

          {/* Central Journey Indicator (1 col) */}
          <div className="lg:col-span-1 flex flex-col items-center justify-center gap-1.5 py-2">
            <div className="w-10 h-10 rounded-lg bg-surface-container-low border border-surface-container-highest text-primary-container flex items-center justify-center shadow-2xs">
              <ArrowRight size={18} weight="bold" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider text-outline text-center">
              {member.transferHistory && member.transferHistory.length > 0
                ? t('members:registry.relocationCount', {
                    count: member.transferHistory.length,
                    defaultValue: '{{count}} Relocation(s)',
                  })
                : t('members:registry.nativeSeat', 'Native Seat')}
            </span>
          </div>

          {/* Pillar 2: Current Resident Hub (3 cols) */}
          <div className="lg:col-span-3 p-5 rounded-lg bg-white border border-secondary-container shadow-2xs flex flex-col justify-between gap-3 relative overflow-hidden group">
            <div className="absolute top-0 left-0 right-0 h-1 bg-brand-secondary" />
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[10px] font-black uppercase tracking-wider bg-success-subtle text-success-text border border-secondary-container">
                <span className="w-2 h-2 rounded-full bg-brand-secondary animate-pulse" />
                {t(
                  'members:registry.activeJurisdiction',
                  'Active Jurisdiction',
                )}
              </span>
              <span className="text-sm font-mono font-black text-brand-secondary bg-success-subtle px-2.5 py-0.5 rounded-sm border border-secondary-container">
                {member.homeTown?.code ?? activeTown?.code ?? 'HUB'}
              </span>
            </div>

            <div>
              <h4 className="text-xl font-black text-on-surface tracking-tight">
                {member.homeTown?.name ??
                  activeTown?.name ??
                  t('members:registry.assignedHub', 'Assigned Hub')}
              </h4>
              <div className="flex items-center gap-1.5 text-xs text-outline mt-1">
                <Buildings size={14} className="text-brand-secondary" />
                <span>
                  {t(
                    'members:registry.currentHub',
                    'Official Current Hub in Cameroon',
                  )}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-surface-container flex items-center justify-between text-[11px] text-on-surface-variant">
              <span className="font-medium">
                {t(
                  'members:registry.jurisdictionStatus',
                  'Jurisdiction Status:',
                )}
              </span>
              <span className="font-bold text-success-text">
                {t('members:registry.activeRoll', 'Active Roll Member')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Chronological Relocation Ledger */}
      <div className="bg-white rounded-xl border border-surface-container-highest p-6 sm:p-8 shadow-xs flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-surface-container">
          <div>
            <h3 className="text-base font-bold text-on-surface">
              {t(
                'members:registry.transferLedger',
                'Transfer Ledger & Hub Endorsements',
              )}
            </h3>
            <p className="text-xs text-outline mt-0.5">
              Complete chronological audit record of community transfers,
              inter-city relocations, and administrative authorizations.
            </p>
          </div>

          <span className="text-xs font-bold text-outline px-3 py-1 rounded-sm bg-surface-container-low border border-surface-container-highest self-start sm:self-auto">
            {t('members:registry.historicalEvents', {
              count: (member.transferHistory?.length || 0) + 1,
              defaultValue: '{{count}} Historical Events',
            })}
          </span>
        </div>

        {/* Illustrated Timeline */}
        <div className="relative pl-6 before:content-[''] before:absolute before:left-2 before:top-3 before:bottom-3 before:w-0.5 before:bg-surface-container-highest flex flex-col gap-6">
          {/* Dynamic Transfer History Events (most recent first) */}
          {member.transferHistory && member.transferHistory.length > 0 ? (
            [...member.transferHistory].reverse().map((record, idx) => {
              const fromTown = townsMap.get(record.fromTownId);
              const toTown = townsMap.get(record.toTownId);
              const transferIndex = member.transferHistory.length - idx;

              return (
                <div
                  key={`${record.transferredAt}-${idx}`}
                  className="relative flex items-start gap-4"
                >
                  <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-primary-container text-white flex items-center justify-center ring-4 ring-white shadow-xs">
                    <ArrowsLeftRight size={11} weight="bold" />
                  </div>
                  <div className="p-5 rounded-lg bg-white border border-surface-container-highest hover:border-primary-container/40 shadow-2xs hover:shadow-xs transition-all flex-1 flex flex-col gap-3 group">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-sm text-[10px] font-black uppercase tracking-wider bg-on-primary-container text-primary-container border border-peach-container">
                          {t('members:registry.relocationN', {
                            n: transferIndex,
                            defaultValue: 'Relocation #{{n}}',
                          })}
                        </span>
                        <div className="flex items-center gap-2 font-bold text-sm text-on-surface">
                          <span>
                            {fromTown?.name ||
                              t('members:registry.previousHub', 'Previous Hub')}
                          </span>
                          <span className="text-xs font-mono text-outline">
                            ({fromTown?.code || '—'})
                          </span>
                          <ArrowRight
                            size={14}
                            weight="bold"
                            className="text-primary-container"
                          />
                          <span>
                            {toTown?.name ||
                              t('members:registry.newHub', 'New Hub')}
                          </span>
                          <span className="text-xs font-mono text-outline">
                            ({toTown?.code || '—'})
                          </span>
                        </div>
                      </div>

                      <span className="text-xs font-bold text-outline shrink-0">
                        {record.transferredAt
                          ? formatDate(record.transferredAt, {
                              locale: 'en-GB',
                            })
                          : t('members:registry.recent', 'Recent')}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-outline">
                      <ShieldCheck
                        size={16}
                        weight="bold"
                        className="text-brand-secondary"
                      />
                      <span>
                        {t('members:registry.authorizedBy', 'Authorized by')}{' '}
                        <strong className="text-on-surface font-bold">
                          {record.transferredBy}
                        </strong>
                      </span>
                    </div>

                    {record.reason && (
                      <div className="p-3 rounded-md bg-surface-container-low/60 border border-surface-container text-xs text-on-surface-variant leading-relaxed">
                        <span className="font-bold text-on-peach-container block mb-0.5">
                          {t(
                            'members:registry.transferNotes',
                            'Transfer Notes:',
                          )}
                        </span>
                        {record.reason}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            /* Uninterrupted Native Residency Callout if 0 transfers */
            <div className="relative flex items-start gap-4">
              <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-brand-secondary text-white flex items-center justify-center ring-4 ring-white shadow-xs">
                <ShieldCheck size={13} weight="bold" />
              </div>
              <div className="p-4 rounded-lg bg-success-subtle/60 border border-secondary-container flex-1 flex flex-col gap-1">
                <span className="text-xs font-bold text-success-text">
                  {t(
                    'members:registry.unbrokenTitle',
                    'Unbroken Native Hub Residency',
                  )}
                </span>
                <p className="text-xs text-on-surface-variant">
                  {t(
                    'members:registry.unbrokenDesc',
                    'This member has remained in continuous, uninterrupted engagement with their primary hub since enrollment. No inter-hub relocations have taken place.',
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Base Event: Initial Enrollment */}
          <div className="relative flex items-start gap-4">
            <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-brand-secondary text-white flex items-center justify-center ring-4 ring-white shadow-xs">
              <CheckCircle size={14} weight="fill" />
            </div>
            <div className="p-5 rounded-lg bg-surface-container-low/70 border border-surface-container-highest flex-1 flex flex-col gap-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-xs font-bold text-on-surface">
                  {t(
                    'members:registry.firstEnrollment',
                    'Official Inception & First Enrollment at',
                  )}{' '}
                  {member.transferHistory && member.transferHistory.length > 0
                    ? townsMap.get(member.transferHistory[0].fromTownId)
                        ?.name || t('members:registry.activeHub', 'Active Hub')
                    : (member.homeTown?.name ??
                      t('members:registry.activeHub', 'Active Hub'))}
                </span>
                <span className="text-xs font-semibold text-outline">
                  {member.createdAt
                    ? formatDate(member.createdAt, { locale: 'en-GB' })
                    : t('members:registry.active', 'Active')}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {t(
                  'members:registry.enrollmentDesc',
                  'Formally registered into the Cameroon Youth Community roll under active coordination and administrative supervision.',
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
