import { useTownContext, useTranslation } from '@jrs/client-core';
import { CAMEROON_REGIONS, type ITown, mapTownCodeToIso } from '@jrs/shared';
import {
  CaretRight,
  Check,
  Compass,
  MapPin,
  MapTrifold,
} from '@phosphor-icons/react';
import type React from 'react';
import { useId, useState } from 'react';
import { SearchInput } from '../../../components';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { ModalHeader } from '../../../components/ModalHeader';

interface HubSwitcherModalProps {
  onClose: () => void;
  onOpenMapView: () => void;
}

/** Lowercase and without accents, so "edea" finds "Edéa". */
const simplify = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');

export function HubSwitcherModal({
  onClose,
  onOpenMapView,
}: HubSwitcherModalProps): React.ReactElement {
  const { t, i18n } = useTranslation();
  const { availableTowns, accessibleTowns, activeTown, setActiveTownId } =
    useTownContext();
  const [search, setSearch] = useState('');
  const titleId = useId();

  const regionOf = ({ code }: ITown) => {
    const region = CAMEROON_REGIONS[mapTownCodeToIso(code) ?? ''];
    if (!region) return t('common:country');
    return i18n.language.startsWith('fr')
      ? region.displayNameFr
      : region.displayNameEn;
  };
  const towns = availableTowns.filter((town) =>
    [town.name, town.code, regionOf(town)].some((text) =>
      simplify(text).includes(simplify(search.trim())),
    ),
  );

  return (
    <AppModal
      isOpen
      onClose={onClose}
      closeOnEscape
      aria-labelledby={titleId}
      panelClassName="relative w-full max-w-lg bg-white rounded-xl shadow-2xl border border-surface-container-highest overflow-hidden flex flex-col max-h-[85vh]"
    >
      <ModalHeader
        icon={Compass}
        title={t('dashboard:hubSwitcher.title')}
        subtitle={t('dashboard:hubSwitcher.activeCount', {
          count: availableTowns.length,
        })}
        titleId={titleId}
        onClose={onClose}
      />

      <div className="px-6 py-3 flex border-b border-surface-container">
        <SearchInput
          grow
          value={search}
          onChange={setSearch}
          placeholder={t('dashboard:hubSwitcher.searchPlaceholder')}
        />
      </div>

      <div className="p-4 overflow-y-auto flex flex-col gap-2 max-h-[340px]">
        {towns.map((town) => {
          const isCurrent = town.id === activeTown?.id;
          const canSelect = accessibleTowns.some(({ id }) => id === town.id);
          return (
            <button
              type="button"
              key={town.id}
              disabled={!canSelect}
              aria-current={isCurrent}
              onClick={async () => {
                await setActiveTownId(town.id);
                onClose();
              }}
              className={`group flex items-center gap-3 p-3 text-left rounded-sm border transition-all ${
                !canSelect
                  ? 'cursor-not-allowed bg-surface-container-low border-surface-container-highest opacity-50'
                  : isCurrent
                    ? 'cursor-pointer bg-on-primary-container border-peach-border-strong'
                    : 'cursor-pointer bg-white border-surface-container-highest hover:border-primary-container/50'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-sm flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                  isCurrent
                    ? 'bg-primary-container text-white'
                    : 'bg-surface-container-low text-on-surface-variant border border-surface-container-highest'
                }`}
              >
                {town.code}
              </span>
              <span className="flex flex-col min-w-0 flex-1">
                <span className="flex items-center gap-2 text-xs font-bold text-on-surface">
                  {town.name}
                  {isCurrent && (
                    <span className="px-2 py-0.5 rounded-sm bg-peach-container text-on-peach-container text-[10px]">
                      {t('dashboard:hubSwitcher.current')}
                    </span>
                  )}
                </span>
                <span className="text-[11px] text-outline flex items-center gap-1 mt-0.5">
                  <MapPin
                    size={12}
                    weight="fill"
                    className="text-brand-secondary shrink-0"
                  />
                  {regionOf(town)}
                </span>
              </span>
              {isCurrent ? (
                <Check
                  size={16}
                  weight="bold"
                  className="text-primary-container shrink-0"
                />
              ) : (
                <CaretRight
                  size={14}
                  weight="bold"
                  className="text-outline group-hover:text-primary-container shrink-0"
                />
              )}
            </button>
          );
        })}

        {towns.length === 0 && (
          <div className="py-10 text-center">
            <p className="text-xs font-bold text-on-surface">
              {t('dashboard:hubSwitcher.noHubsFound')}
            </p>
            <p className="text-[11px] text-outline mt-0.5">
              {t('dashboard:hubSwitcher.tryOther')}
            </p>
          </div>
        )}
      </div>

      <div className="p-4 bg-surface-container-low border-t border-surface-container-highest">
        <Button
          variant="outline"
          onClick={() => {
            onClose();
            onOpenMapView();
          }}
          className="w-full"
        >
          <MapTrifold
            size={17}
            weight="duotone"
            className="text-primary-container"
          />
          {t('dashboard:hubSwitcher.openMapView')}
        </Button>
      </div>
    </AppModal>
  );
}
