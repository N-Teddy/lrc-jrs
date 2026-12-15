import { useTranslation } from '@jrs/client-core';
import type { IAuthUser, ITown } from '@jrs/shared';
import { ArrowRight, MapPin, SignOut } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
} from 'react-simple-maps';
import cameroonGeo from '../../../assets/geo/cameroon-regions.json';
import { Button } from '../../../components/Button';
import { ConfirmDestructiveDialog } from '../../../components/ConfirmDestructiveDialog';
import { LanguageToggle } from '../../../components/LanguageToggle';
import { colors } from '../../../constants/colors';
import {
  CAMEROON_REGIONS,
  CAMEROON_TOWNS_CONFIG,
} from '../config/cameroon-map.config';
import { useRegionSelector } from '../hooks/use-region-selector';
import { TownStatsCarousel } from './TownStatsCarousel';

interface RegionSelectorScreenProps {
  user: IAuthUser;
  onTownSelected: (town: ITown) => void;
}

export const RegionSelectorScreen: React.FC<RegionSelectorScreenProps> = ({
  user,
  onTownSelected,
}) => {
  const { t, i18n } = useTranslation();
  const isFrench = i18n.language?.startsWith('fr');
  const [isSignOutConfirmOpen, setIsSignOutConfirmOpen] = useState(false);
  const {
    signOut,
    availableTowns,
    accessibleTownIds,
    selectedTown,
    hoveredIso,
    setHoveredIso,
    hoveredInfo,
    setHoveredInfo,
    clearHover,
    isEntering,
    isoToTowns,
    selectedIso,
    selectedRegionConfig,
    townToIsoMap,
    handleSelectTown,
    handleConfirmAndEnter,
    handleContainerMouseMove,
  } = useRegionSelector({ user, onTownSelected });

  return (
    <div
      className="relative flex h-screen w-full overflow-hidden bg-[#faf8f5] select-none"
      onMouseMove={handleContainerMouseMove}
    >
      {/* Background Subtle Grid Texture */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--color-surface-container-highest)_1px,transparent_1px)] [background-size:28px_28px] opacity-40" />

      {/* Floating Hover Tooltip */}
      {hoveredInfo && (
        <div
          className="pointer-events-none fixed z-50 transform -translate-x-1/2 -translate-y-full mb-3 px-3 py-1.5 rounded-lg bg-on-surface/95 text-white text-xs font-semibold shadow-xl border border-white/10 flex items-center gap-2 backdrop-blur-md animate-in fade-in zoom-in-95 duration-100"
          style={{ left: hoveredInfo.x, top: hoveredInfo.y - 12 }}
        >
          <MapPin
            size={14}
            weight="fill"
            className={
              hoveredInfo.hasHub ? 'text-peach-border-strong' : 'text-[#ded5d0]'
            }
          />
          <div className="flex flex-col leading-tight">
            <span>{hoveredInfo.title}</span>
            {hoveredInfo.subtitle && (
              <span className="text-[10px] text-[#ded5d0] font-normal">
                {hoveredInfo.subtitle}
              </span>
            )}
          </div>
          {hoveredInfo.hasHub && (
            <span className="text-[9px] bg-primary-container text-white px-1.5 py-0.5 rounded-sm font-bold uppercase ml-1">
              {t('towns:activeHub')}
            </span>
          )}
        </div>
      )}

      {/* Top Left Floating Title Overlay */}
      <div className="absolute top-6 left-8 z-20">
        <h1 className="text-2xl font-black tracking-tight text-on-surface sm:text-3xl">
          {t('towns:selectHubTitle')}
        </h1>
        <p className="mt-1 max-w-md text-xs sm:text-sm text-[#6e5850]">
          {t('towns:selectHubSubtitle')}
        </p>
      </div>

      {/* Top Right Floating Profile & Sign Out Controls */}
      <div className="absolute top-6 right-8 z-20 flex items-center gap-3">
        <LanguageToggle size="md" />

        <div className="flex h-10 items-center gap-2.5 rounded-sm border border-surface-container-highest bg-white/90 px-3.5 text-xs shadow-xs backdrop-blur-md">
          <span className="rounded bg-brand-secondary-subtle px-2 py-0.5 text-[11px] font-bold text-brand-secondary">
            {user.role}
          </span>
          <span className="font-semibold text-on-surface">{user.fullName}</span>
        </div>

        <Button
          variant="custom"
          type="button"
          onClick={() => setIsSignOutConfirmOpen(true)}
          className="flex h-10 cursor-pointer items-center gap-2 rounded-sm border border-peach-border bg-on-primary-container px-3.5 text-xs font-bold text-error shadow-xs backdrop-blur-md transition hover:bg-error-container"
          title={t('common:signOut')}
        >
          <SignOut size={16} weight="bold" />
          <span>{t('common:signOut')}</span>
        </Button>
      </div>

      {/* Left Side Regional Stats Carousel */}
      <TownStatsCarousel
        towns={availableTowns}
        accessibleTownIds={accessibleTownIds}
        townToIsoMap={townToIsoMap}
        selectedTownId={selectedTown?.id ?? null}
        selectedIso={selectedIso}
        isFrench={isFrench}
      />

      {/* Main Expansive Center Map Canvas */}
      <div className="relative flex h-full w-full flex-1 items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="relative flex h-full w-full max-h-[94vh] max-w-6xl items-center justify-center">
          <ComposableMap
            projection="geoMercator"
            projectionConfig={{
              center: [12.5, 7.35],
              scale: 4500,
            }}
            width={1000}
            height={900}
            className="h-full w-full translate-x-[11%] object-contain drop-shadow-sm"
          >
            <Geographies geography={cameroonGeo as any}>
              {({ geographies }) =>
                geographies.map((geo) => {
                  const iso = geo.properties?.shapeISO || '';
                  const townsInRegion = isoToTowns[iso] || [];
                  const selectableTowns = townsInRegion.filter((town) =>
                    accessibleTownIds.has(town.id),
                  );
                  const hasTown = townsInRegion.length > 0;
                  const hasAccessibleTown = selectableTowns.length > 0;
                  const isSelected = selectedIso === iso;
                  const isHovered = hoveredIso === iso;
                  const regionConfig = CAMEROON_REGIONS[iso];
                  const regionName = isFrench
                    ? regionConfig?.displayNameFr ||
                      geo.properties?.shapeName ||
                      'Région'
                    : regionConfig?.displayNameEn ||
                      geo.properties?.shapeName ||
                      'Region';

                  let fillColor: string = colors.container;
                  let strokeColor: string = colors.mapStroke;
                  let strokeWidth = 0.9;

                  if (isSelected) {
                    fillColor = isHovered ? colors.primaryDark : colors.primary;
                    strokeColor = colors.mapAccentStroke;
                    strokeWidth = 2.2;
                  } else if (hasAccessibleTown) {
                    fillColor = isHovered
                      ? colors.peachContainer
                      : colors.secondarySubtle;
                    strokeColor = isHovered ? colors.primary : colors.secondary;
                    strokeWidth = isHovered ? 2 : 1.5;
                  } else if (isHovered) {
                    fillColor = colors.mapFill;
                    strokeColor = colors.mapStrokeStrong;
                    strokeWidth = 1.1;
                  }

                  const subtitle = hasTown
                    ? townsInRegion
                        .map((t) => `${t.name} (${t.code})`)
                        .join(' • ')
                    : t('towns:noActiveHub');

                  return (
                    <Geography
                      key={geo.rsmKey}
                      geography={geo}
                      onMouseEnter={(e: React.MouseEvent) => {
                        setHoveredIso(iso);
                        setHoveredInfo({
                          title: regionName,
                          subtitle,
                          hasHub: hasAccessibleTown,
                          x: e.clientX,
                          y: e.clientY,
                        });
                      }}
                      onMouseMove={(e: React.MouseEvent) => {
                        setHoveredInfo((prev) =>
                          prev
                            ? {
                                ...prev,
                                x: e.clientX,
                                y: e.clientY,
                              }
                            : null,
                        );
                      }}
                      onMouseLeave={clearHover}
                      onClick={() => {
                        if (selectableTowns.length === 1) {
                          handleSelectTown(selectableTowns[0]);
                        } else if (selectableTowns.length > 1) {
                          const currentIndex = selectableTowns.findIndex(
                            (t) => t.id === selectedTown?.id,
                          );
                          if (currentIndex >= 0) {
                            const nextTown =
                              selectableTowns[
                                (currentIndex + 1) % selectableTowns.length
                              ];
                            handleSelectTown(nextTown);
                          } else {
                            handleSelectTown(selectableTowns[0]);
                          }
                        }
                      }}
                      fill={fillColor}
                      stroke={strokeColor}
                      strokeWidth={strokeWidth}
                      className={`transition-all duration-200 outline-none ${
                        hasAccessibleTown
                          ? 'cursor-pointer'
                          : hasTown
                            ? 'cursor-not-allowed opacity-45'
                            : 'cursor-default'
                      }`}
                    />
                  );
                })
              }
            </Geographies>

            {/* Town Pins / Interactive Markers */}
            {availableTowns.map((town) => {
              const code = town.code.toUpperCase();
              const townConfig = CAMEROON_TOWNS_CONFIG[code];
              const iso = townToIsoMap[code] || townConfig?.regionIso;
              const regionConfig = iso ? CAMEROON_REGIONS[iso] : null;

              const coordinates =
                townConfig?.coordinates || regionConfig?.coordinates;
              if (!coordinates) return null;

              const canAccessTown = accessibleTownIds.has(town.id);
              const isSelected = selectedTown?.id === town.id;
              const labelDy = townConfig?.labelOffset
                ? townConfig.labelOffset[1]
                : isSelected
                  ? -16
                  : -13;
              const labelDx = townConfig?.labelOffset
                ? townConfig.labelOffset[0]
                : 0;

              return (
                <Marker
                  key={town.id}
                  coordinates={coordinates}
                  onClick={() => {
                    if (canAccessTown) handleSelectTown(town);
                  }}
                >
                  <g
                    className={`group ${canAccessTown ? 'cursor-pointer' : 'cursor-not-allowed opacity-35'}`}
                    onMouseEnter={(e: React.MouseEvent) => {
                      setHoveredInfo({
                        title: `${town.name} (${town.code})`,
                        subtitle: isFrench
                          ? regionConfig?.displayNameFr
                          : regionConfig?.displayNameEn,
                        hasHub: true,
                        x: e.clientX,
                        y: e.clientY,
                      });
                    }}
                    onMouseMove={(e: React.MouseEvent) => {
                      setHoveredInfo((prev) =>
                        prev
                          ? {
                              ...prev,
                              x: e.clientX,
                              y: e.clientY,
                            }
                          : null,
                      );
                    }}
                    onMouseLeave={clearHover}
                  >
                    {/* Outer pulsing ring */}
                    <circle
                      r={isSelected ? 14 : 9}
                      className={
                        isSelected
                          ? 'fill-primary-container/35 animate-ping'
                          : 'fill-brand-secondary/30'
                      }
                    />

                    {/* Center solid pin */}
                    <circle
                      r={isSelected ? 7 : 5.5}
                      fill={isSelected ? colors.primary : colors.secondary}
                      stroke={colors.card}
                      strokeWidth={2.2}
                      className="transition-transform group-hover:scale-125"
                    />

                    {/* Text Label */}
                    <g transform={`translate(${labelDx}, ${labelDy})`}>
                      <text
                        textAnchor="middle"
                        style={{
                          fontFamily: 'system-ui, -apple-system, sans-serif',
                          fontSize: isSelected ? '13px' : '11px',
                          fontWeight: isSelected ? 800 : 700,
                          fill: isSelected ? colors.primary : colors.onSurface,
                          filter:
                            'drop-shadow(0 1px 3px rgba(255,255,255,0.95))',
                        }}
                      >
                        {town.name}
                      </text>
                    </g>
                  </g>
                </Marker>
              );
            })}
          </ComposableMap>
        </div>
      </div>

      <label className="absolute bottom-8 left-8 z-20 flex w-64 flex-col gap-1.5 rounded-sm border border-surface-container-highest bg-white/95 p-3 text-xs font-semibold text-on-surface shadow-xl backdrop-blur-md">
        <span>{t('towns:selectHubTitle')}</span>
        <select
          aria-label={t('towns:selectHubTitle')}
          value={selectedTown?.id ?? ''}
          onChange={(event) => {
            const town = availableTowns.find(
              (option) => option.id === event.target.value,
            );
            if (town && accessibleTownIds.has(town.id)) handleSelectTown(town);
          }}
          className="h-10 rounded-sm border border-surface-container-highest bg-white px-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-container"
        >
          <option value="" disabled>
            {t('towns:selectHubTitle')}
          </option>
          {availableTowns
            .filter((town) => accessibleTownIds.has(town.id))
            .map((town) => (
              <option key={town.id} value={town.id}>
                {town.name} ({town.code})
              </option>
            ))}
        </select>
      </label>

      {/* Floating Selected Hub Action Card (Bottom-Right) */}
      {selectedTown ? (
        <div className="absolute right-8 bottom-8 z-20 w-80 rounded-sm border border-surface-container-highest bg-white/95 p-5 shadow-xl backdrop-blur-md transition-all duration-300 sm:w-92">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                {(isFrench
                  ? selectedRegionConfig?.displayNameFr
                  : selectedRegionConfig?.displayNameEn) ||
                  t('towns:activeHub')}
              </span>
              <h2 className="mt-0.5 text-xl font-bold text-on-surface">
                {selectedTown.name}
              </h2>
            </div>
            <span className="rounded-sm border border-surface-container-highest bg-surface-container-low px-2.5 py-1 font-mono text-xs font-bold text-primary-container">
              {selectedTown.code}
            </span>
          </div>

          <div className="mt-2.5 flex items-center gap-2 text-xs text-brand-secondary">
            <span className="inline-block h-2 w-2 rounded-full bg-brand-secondary animate-pulse" />
            <span className="font-semibold">{t('towns:activeWorkspace')}</span>
          </div>

          <div className="mt-4">
            <Button
              variant="primary"
              size="lg"
              type="button"
              onClick={handleConfirmAndEnter}
              disabled={isEntering}
              className="w-full"
            >
              <span>
                {t('towns:enterWorkspace', { town: selectedTown.name })}
              </span>
              <ArrowRight size={18} weight="bold" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="absolute right-8 bottom-8 z-20 w-80 rounded-sm border border-surface-container-highest bg-white/95 p-6 text-center text-outline shadow-xl backdrop-blur-md sm:w-92">
          <MapPin size={28} className="mx-auto mb-2 text-primary-container" />
          <p className="font-semibold text-sm text-on-surface">
            {t('towns:noRegionSelected')}
          </p>
          <p className="mt-1 text-xs">{t('towns:clickHighlighted')}</p>
        </div>
      )}

      {/* Sign Out Confirmation */}
      <ConfirmDestructiveDialog
        isOpen={isSignOutConfirmOpen}
        onClose={() => setIsSignOutConfirmOpen(false)}
        onConfirm={signOut}
        isConfirming={false}
        title={t('common:signOut')}
        subtitle={t('common:confirmLogoutDesc')}
        message={t('common:logoutConfirmBody')}
      />
    </div>
  );
};
