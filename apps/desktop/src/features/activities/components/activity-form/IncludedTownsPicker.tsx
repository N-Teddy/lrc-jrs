import { useTranslation } from '@jrs/client-core';
import type { ITown } from '@jrs/shared';
import { Buildings, Check, CheckCircle } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';

interface IncludedTownsPickerProps {
  /** The towns that can be added, without the host. */
  towns: ITown[];
  selectedIds: string[];
  onChange: (townIds: string[]) => void;
}

export const IncludedTownsPicker: React.FC<IncludedTownsPickerProps> = ({
  towns,
  selectedIds,
  onChange,
}) => {
  const { t } = useTranslation(['activities', 'common']);
  return (
    <div className="sm:col-span-2 rounded-lg border border-[#e8dfd8] bg-gradient-to-br from-[#faf8f6] via-[#fdfcfb] to-[#f7f2ef] p-4 sm:p-4.5 flex flex-col gap-3 shadow-2xs">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-[#fff0eb] border border-peach-container text-primary-container flex items-center justify-center shrink-0 shadow-2xs">
            <Buildings size={16} weight="duotone" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs text-on-surface">
                {t('activities:form.participatingTowns')}
              </span>
              {selectedIds.length > 0 ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold bg-brand-secondary-subtle text-success-text border border-secondary-container animate-in fade-in zoom-in-95 duration-150">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary" />
                  <span>
                    {t('activities:form.townsSelected', {
                      count: selectedIds.length,
                    })}
                  </span>
                </span>
              ) : (
                <span className="text-[10px] font-semibold text-outline bg-white border border-surface-container-highest px-1.5 py-0.5 rounded-sm">
                  {t('common:optional')}
                </span>
              )}
            </div>
            <span className="text-[11px] text-outline">
              {t('activities:form.participatingTownsDesc')}
            </span>
          </div>
        </div>

        {towns.length > 0 && (
          <div className="flex items-center gap-1.5 bg-white border border-surface-container-highest rounded-md p-0.5 shadow-2xs">
            <Button
              variant="custom"
              type="button"
              onClick={() => onChange(towns.map((town) => town.id))}
              className="px-2 py-1 rounded text-[11px] font-bold text-primary-container hover:bg-on-primary-container transition-colors cursor-pointer"
            >
              {t('common:selectAll')}
            </Button>
            <span className="text-surface-container-highest">·</span>
            <Button
              variant="custom"
              type="button"
              onClick={() => onChange([])}
              disabled={selectedIds.length === 0}
              className="px-2 py-1 rounded text-[11px] font-medium text-outline hover:bg-surface-container-low disabled:opacity-40 disabled:hover:bg-transparent transition-colors cursor-pointer"
            >
              {t('common:clear')}
            </Button>
          </div>
        )}
      </div>

      {/* Grid of Interactive Town Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
        {towns.map((town) => {
          const isSelected = selectedIds.includes(town.id);
          return (
            <Button
              variant="custom"
              key={town.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() =>
                onChange(
                  isSelected
                    ? selectedIds.filter((id) => id !== town.id)
                    : [...selectedIds, town.id],
                )
              }
              className={`relative group rounded-md p-3 text-left transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 border ${
                isSelected
                  ? 'bg-white border-primary-container shadow-xs ring-2 ring-primary-container/15'
                  : 'bg-white/90 border-[#e8dfd8] hover:border-primary-container/40 hover:bg-white hover:shadow-2xs'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-all duration-150 ${
                    isSelected
                      ? 'bg-primary-container border-primary-container text-white shadow-2xs'
                      : 'border-border-strong bg-white group-hover:border-primary-container/60'
                  }`}
                >
                  {isSelected && <Check size={11} weight="bold" />}
                </span>
                <div className="flex flex-col min-w-0">
                  <span
                    className={`text-xs font-bold truncate leading-tight transition-colors ${
                      isSelected ? 'text-on-surface' : 'text-[#3d322e]'
                    }`}
                  >
                    {town.name}
                  </span>
                </div>
              </div>

              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 border transition-colors ${
                  isSelected
                    ? 'bg-[#fff0eb] border-peach-container text-primary-container'
                    : 'bg-surface-container-low border-surface-container-highest text-outline'
                }`}
              >
                {town.code}
              </span>
            </Button>
          );
        })}

        {towns.length === 0 && (
          <div className="col-span-full py-4 text-center text-xs text-outline italic bg-white/60 rounded-md border border-dashed border-[#e8dfd8]">
            {t('activities:form.noAdditionalTowns')}
          </div>
        )}
      </div>

      {/* Multi-Town Scope Notice Banner */}
      {selectedIds.length > 0 && (
        <div className="mt-1 p-3 rounded-md bg-white border border-secondary-container flex items-start gap-2.5 shadow-2xs animate-in fade-in slide-in-from-top-1 duration-150">
          <CheckCircle
            size={18}
            weight="fill"
            className="text-brand-secondary shrink-0 mt-0.5"
          />
          <div className="flex flex-col text-xs text-success-text leading-relaxed">
            <span className="font-bold">
              {t('activities:form.interTownActivated')}
            </span>
            <span className="text-brand-secondary text-[11px]">
              {t('activities:form.interTownDesc', {
                towns: towns
                  .filter((town) => selectedIds.includes(town.id))
                  .map((town) => town.name)
                  .join(', '),
              })}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
