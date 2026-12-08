import { useAuth, useTranslation } from '@jrs/client-core';
import {
  CaretRight,
  Check,
  Compass,
  MagnifyingGlass,
  MapPin,
  MapTrifold,
  Sparkle,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useRef } from 'react';
import { Button } from '../../../components/Button';
import { useHubSwitcher } from '../hooks/use-hub-switcher';

interface HubSwitcherPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenMapView: () => void;
  isSidebarCollapsed?: boolean;
}

export const HubSwitcherPopover: React.FC<HubSwitcherPopoverProps> = ({
  isOpen,
  onClose,
  onOpenMapView,
}) => {
  const { t, i18n } = useTranslation();
  const isFrench = i18n.language?.startsWith('fr');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuth();
  const {
    availableTowns,
    activeTownId,
    searchQuery,
    setSearchQuery,
    filteredTowns,
    getRegionName,
    selectTown,
  } = useHubSwitcher();

  // Focus search input when modal opens
  useEffect(() => {
    if (isOpen) {
      searchInputRef.current?.focus();
    }
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isTownActive = (t: { id: string; code?: string }) => {
    const targetIdOrCode = activeTownId || user?.homeTownId;
    if (!targetIdOrCode) return false;
    const normalized = targetIdOrCode.toUpperCase();
    return (
      t.id === targetIdOrCode || (t.code && t.code.toUpperCase() === normalized)
    );
  };

  const currentTown = availableTowns.find(isTownActive);

  return (
    <div className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      {/* Click-outside backdrop */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Centered Modal Card */}
      <div className="relative w-full max-w-lg bg-white rounded-md shadow-2xl border border-surface-container-highest overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150 z-10">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#faf6f4] to-surface-container-low border-b border-surface-container-highest flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-white border border-peach-container text-primary-container flex items-center justify-center shadow-xs">
              <Compass size={22} weight="duotone" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-on-surface tracking-tight">
                {t('dashboard:hubSwitcher.title')}
              </h3>
              <p className="text-[11px] text-outline">
                {t('dashboard:hubSwitcher.scope')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-white border border-surface-container-highest text-brand-secondary text-[11px] font-bold shadow-2xs">
              {t('dashboard:hubSwitcher.activeCount', {
                count: availableTowns.length,
              })}
            </span>
            <Button
              variant="outline"
              size="md"
              type="button"
              onClick={onClose}
              className="text-outline hover:text-on-surface hover:border-primary-container"
            >
              <X size={15} weight="bold" />
            </Button>
          </div>
        </div>

        {/* Search Input Bar */}
        <div className="px-5 py-3 border-b border-surface-container bg-white">
          <div className="relative flex items-center">
            <MagnifyingGlass
              size={16}
              className="absolute left-3 text-outline"
              weight="bold"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('dashboard:hubSwitcher.searchPlaceholder')}
              className="w-full pl-9 pr-8 py-2 bg-surface-container-low border border-surface-container-highest rounded-md text-xs text-on-surface placeholder:text-outline outline-none transition focus:bg-white focus:border-primary-container focus:ring-2 focus:ring-primary-container/15"
            />
            {searchQuery && (
              <Button
                variant="custom"
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 text-outline hover:text-on-surface p-0.5 rounded cursor-pointer"
              >
                <X size={13} weight="bold" />
              </Button>
            )}
          </div>
        </div>

        {/* Current Active Hub Banner */}
        {currentTown && !searchQuery && (
          <div className="mx-5 mt-3 px-3 py-2 rounded-lg bg-brand-secondary-subtle border border-secondary-container flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-brand-secondary animate-pulse shrink-0" />
              <span className="text-success-text font-semibold truncate">
                Active:{' '}
                <strong className="font-bold">
                  {currentTown.name} ({currentTown.code})
                </strong>{' '}
                · {getRegionName(currentTown.code, isFrench ? 'fr' : 'en')}
              </span>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-brand-secondary shrink-0">
              {t('dashboard:hubSwitcher.current')}
            </span>
          </div>
        )}

        {/* Hub List */}
        <div className="p-4 overflow-y-auto space-y-2 max-h-[340px]">
          {filteredTowns.map((town) => {
            const isCurrent = isTownActive(town);
            const regionName = getRegionName(town.code, isFrench ? 'fr' : 'en');

            return (
              <div
                key={town.id}
                onClick={async () => {
                  await selectTown(town.id);
                  onClose();
                }}
                className={`group flex items-center justify-between p-3 rounded-lg cursor-pointer transition-all ${
                  isCurrent
                    ? 'bg-on-primary-container border border-peach-border-strong shadow-xs'
                    : 'bg-white border border-surface-container-highest hover:border-primary-container/50 hover:bg-[#faf6f4] hover:shadow-xs'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-mono font-bold shrink-0 shadow-2xs ${
                      isCurrent
                        ? 'bg-primary-container text-white shadow-xs'
                        : 'bg-surface-container-low text-on-surface-variant border border-surface-container-highest group-hover:bg-white group-hover:text-primary-container'
                    }`}
                  >
                    {town.code}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-on-surface truncate group-hover:text-primary-container transition-colors">
                        {town.name} {t('towns:hub')}
                      </span>
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded-full bg-peach-container text-on-peach-container text-[10px] font-bold">
                          {t('dashboard:hubSwitcher.current')}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-outline flex items-center gap-1 mt-0.5 truncate">
                      <MapPin
                        size={12}
                        weight="fill"
                        className="text-brand-secondary shrink-0"
                      />
                      <span className="truncate">{regionName}</span>
                    </span>
                  </div>
                </div>

                <div className="shrink-0 ml-3">
                  {isCurrent ? (
                    <div className="w-6 h-6 rounded-md bg-primary-container text-white flex items-center justify-center shadow-2xs">
                      <Check size={14} weight="bold" />
                    </div>
                  ) : (
                    <div className="w-6 h-6 rounded-md flex items-center justify-center text-outline group-hover:text-primary-container group-hover:bg-white transition-colors">
                      <CaretRight size={14} weight="bold" />
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {filteredTowns.length === 0 && (
            <div className="py-10 text-center flex flex-col items-center justify-center">
              <div className="w-10 h-10 rounded-full bg-surface-container-low text-outline flex items-center justify-center mb-2">
                <MapPin size={20} weight="duotone" />
              </div>
              <p className="text-xs font-bold text-on-surface">
                {t('dashboard:hubSwitcher.noHubsFound')}
              </p>
              <p className="text-[11px] text-outline mt-0.5">
                {t(
                  'dashboard:hubSwitcher.tryOther',
                  'Try searching with another name or code.',
                )}
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-surface-container-low border-t border-surface-container-highest flex flex-col gap-2.5">
          <Button
            variant="custom"
            type="button"
            onClick={() => {
              onClose();
              onOpenMapView();
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-white text-on-surface text-xs font-bold border border-surface-container-highest shadow-xs hover:border-primary-container hover:text-primary-container hover:bg-[#fff9f7] transition cursor-pointer"
          >
            <MapTrifold
              size={17}
              weight="duotone"
              className="text-primary-container"
            />
            <span>{t('dashboard:hubSwitcher.openMapView')}</span>
          </Button>

          <div className="flex items-center justify-between text-[11px] text-outline px-1">
            <span className="flex items-center gap-1.5">
              <Sparkle
                size={12}
                weight="fill"
                className="text-primary-container"
              />
              <span>{t('common:appName')} Hub</span>
            </span>
            <span className="font-mono text-[10px]">
              {t('dashboard:hubSwitcher.tenRegionsScope')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
