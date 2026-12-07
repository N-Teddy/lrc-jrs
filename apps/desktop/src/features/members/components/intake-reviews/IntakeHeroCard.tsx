import { useTranslation } from '@jrs/client-core';
import { ArrowsClockwise, Link, UserCheck } from '@phosphor-icons/react';
import type React from 'react';

interface IntakeHeroCardProps {
  pendingCount: number;
  activeTownName: string;
  onOpenIntakeLinksModal?: () => void;
  onRefresh: () => void;
  isLoading: boolean;
  isRefetching: boolean;
}

export const IntakeHeroCard: React.FC<IntakeHeroCardProps> = ({
  pendingCount,
  activeTownName,
  onOpenIntakeLinksModal,
  onRefresh,
  isLoading,
  isRefetching,
}) => {
  const { t } = useTranslation();

  return (
    <div className="bg-gradient-to-r from-white via-white to-surface-container-low rounded-xl border border-surface-container-highest p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div className="flex items-center gap-3.5">
        <div className="w-12 h-12 rounded-xl bg-on-primary-container border border-peach-container flex items-center justify-center text-primary-container shrink-0 shadow-2xs">
          <UserCheck size={26} weight="duotone" />
        </div>
        <div className="flex flex-col">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-bold text-on-surface tracking-tight">
              {t('members:intake.title', 'Member Self-Entry Review Queue')}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-surface-container-low text-primary-container border border-surface-container-highest">
              {t('members:intake.awaitingVerification', {
                count: pendingCount,
                defaultValue: `${pendingCount} Awaiting Verification`,
              })}
            </span>
          </div>
          <p className="text-xs text-outline max-w-2xl mt-0.5">
            {t('members:intake.subtitle', {
              town: activeTownName,
              defaultValue: `Members who submitted their details via self-entry links for ${activeTownName}. Review their info and confirm them into the active community directory.`,
            })}
          </p>
        </div>
      </div>

      {/* Action Controls */}
      <div className="flex items-center gap-2 shrink-0 self-start md:self-auto">
        {onOpenIntakeLinksModal && (
          <button
            type="button"
            onClick={onOpenIntakeLinksModal}
            className="h-9 px-3.5 rounded-md bg-surface-container-low hover:bg-surface-container text-on-surface-variant border border-surface-container-highest text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
            title={t(
              'members:intake.createLinkTitle',
              'Create and manage member intake links',
            )}
          >
            <Link size={15} weight="bold" className="text-primary-container" />
            <span>{t('members:intake.createLink', 'Create Link')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading || isRefetching}
          className="w-9 h-9 rounded-md bg-white hover:bg-surface-container-low border border-surface-container-highest text-outline hover:text-on-surface flex items-center justify-center transition-all shadow-2xs cursor-pointer disabled:opacity-50"
          title={t(
            'members:intake.refreshTitle',
            'Refresh review submissions list',
          )}
        >
          <ArrowsClockwise
            size={16}
            weight="bold"
            className={
              isRefetching ? 'animate-spin text-primary-container' : ''
            }
          />
        </button>
      </div>
    </div>
  );
};
