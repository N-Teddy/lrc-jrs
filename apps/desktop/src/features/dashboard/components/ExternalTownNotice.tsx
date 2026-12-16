import { useTownContext, useTranslation } from '@jrs/client-core';
import { ArrowUUpLeft, Buildings } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';

/** Shown while someone looks at another town than their own. */
export const ExternalTownNotice: React.FC<{ homeTownId?: string }> = ({
  homeTownId,
}) => {
  const { t } = useTranslation();
  const { activeTown, isViewingHomeTown, setActiveTownId, canWrite } =
    useTownContext();
  if (isViewingHomeTown || !activeTown) return null;

  return (
    <div className="mb-4 px-5 py-3 rounded-sm bg-warning-subtle border-2 border-warning-border shadow-xs flex flex-wrap items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2 duration-200 shrink-0">
      <div className="flex items-center gap-3.5">
        <div className="w-10 h-10 rounded-sm bg-[#ffecb3] border border-[#ffd54f] flex items-center justify-center text-[#b78103] shrink-0">
          <Buildings size={22} weight="duotone" />
        </div>
        <div className="flex flex-col">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-black text-[#7a5500] uppercase tracking-wider">
              {t('dashboard:externalHubTitle', {
                name: activeTown.name,
                code: activeTown.code,
              })}
            </span>
            <span
              className={`px-2 py-0.5 rounded-sm text-[10px] font-bold ${
                canWrite
                  ? 'bg-secondary-container text-success-text'
                  : 'bg-warning-border text-[#6d4c00]'
              }`}
            >
              {canWrite
                ? t('dashboard:writeAccessBadge')
                : t('dashboard:readOnlyView')}
            </span>
          </div>
          <p className="text-xs text-[#8d6e19] mt-0.5 font-medium">
            {t('dashboard:externalHubDesc')}{' '}
            {!canWrite && t('dashboard:noWriteAccessInTown')}
          </p>
        </div>
      </div>

      {homeTownId && (
        <Button
          variant="custom"
          onClick={() => setActiveTownId(homeTownId)}
          className="px-4 py-2 rounded-sm bg-white hover:bg-[#fff9c4] text-[#7a5500] border border-[#ffd54f] text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowUUpLeft size={16} weight="bold" />
          <span>{t('dashboard:returnToMyHub')}</span>
        </Button>
      )}
    </div>
  );
};
