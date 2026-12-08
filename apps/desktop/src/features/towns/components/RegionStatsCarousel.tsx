import { queryKeys, useHttp, useTranslation } from '@jrs/client-core';
import type { IActivityStats, IMemberStats, ITown } from '@jrs/shared';
import { CAMEROON_REGIONS } from '@jrs/shared';
import {
  CalendarCheck,
  CaretLeft,
  CaretRight,
  MapPin,
  Student,
  UserCircleGear,
  Users,
} from '@phosphor-icons/react';
import { useQueries } from '@tanstack/react-query';
import useEmblaCarousel from 'embla-carousel-react';
import type React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';

const REGION_ISOS = Object.keys(CAMEROON_REGIONS);

interface RegionStatsCarouselProps {
  /** Map of region ISO -> towns located in that region. */
  isoToTowns: Record<string, ITown[]>;
  selectedIso: string | null;
  isFrench: boolean;
}

interface AggregatedRegionStats {
  totalMembers: number;
  activeJrCount: number;
  activePcCount: number;
  pendingActivationCount: number;
  activitiesThisMonth: number;
  isLoading: boolean;
}

function useRegionStats(
  towns: ITown[],
  year: number,
  month: number,
): AggregatedRegionStats {
  const http = useHttp();

  const memberQueries = useQueries({
    queries: towns.map((town) => ({
      queryKey: queryKeys.users.stats(town.id),
      queryFn: () =>
        http.get<IMemberStats>('/users/stats', {
          params: { townId: town.id },
        }),
      enabled: Boolean(town.id),
      retry: false,
      staleTime: 60_000,
    })),
  });

  const activityQueries = useQueries({
    queries: towns.map((town) => ({
      queryKey: queryKeys.activities.stats({
        townId: town.id,
        year,
        month,
      }),
      queryFn: () =>
        http.get<IActivityStats>('/activities/stats', {
          params: { townId: town.id, year, month },
        }),
      enabled: Boolean(town.id),
      retry: false,
      staleTime: 60_000,
    })),
  });

  return useMemo(() => {
    const acc: AggregatedRegionStats = {
      totalMembers: 0,
      activeJrCount: 0,
      activePcCount: 0,
      pendingActivationCount: 0,
      activitiesThisMonth: 0,
      isLoading:
        memberQueries.some((q) => q.isLoading) ||
        activityQueries.some((q) => q.isLoading),
    };
    for (const q of memberQueries) {
      const d = q.data;
      if (!d) continue;
      acc.totalMembers += d.totalMembers ?? 0;
      acc.activeJrCount += d.activeJrCount ?? 0;
      acc.activePcCount += d.activePcCount ?? 0;
      acc.pendingActivationCount += d.pendingActivationCount ?? 0;
    }
    for (const q of activityQueries) {
      acc.activitiesThisMonth += q.data?.totalActivities ?? 0;
    }
    return acc;
  }, [memberQueries, activityQueries]);
}

function StatItem({
  icon: IconCmp,
  label,
  value,
  accentClass,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  accentClass?: string;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-sm bg-surface-container-low/70 border border-surface-container-highest/60 px-2.5 py-2">
      <div
        className={`w-8 h-8 rounded-sm flex items-center justify-center shrink-0 ${accentClass ?? 'bg-white text-primary-container border border-peach-container'}`}
      >
        <IconCmp size={16} weight="bold" />
      </div>
      <div className="flex flex-col min-w-0">
        <span className="text-[10px] font-bold uppercase tracking-wider text-outline truncate">
          {label}
        </span>
        <span className="text-sm font-extrabold text-on-surface leading-tight">
          {value}
        </span>
      </div>
    </div>
  );
}

function RegionSlide({
  towns,
  regionName,
  isSelected,
  isActive,
}: {
  towns: ITown[];
  regionName: string;
  isSelected: boolean;
  isActive: boolean;
}) {
  const { t } = useTranslation();
  const now = new Date();
  const stats = useRegionStats(towns, now.getFullYear(), now.getMonth() + 1);
  const hasHub = towns.length > 0;

  return (
    <div
      className={`mx-1.5 w-[290px] shrink-0 origin-center rounded-sm border p-4 shadow-sm transition-all duration-300 ${
        isActive ? 'scale-100' : 'scale-[0.93] opacity-80'
      } ${
        isSelected
          ? 'border-primary-container/50 bg-white shadow-md'
          : 'border-surface-container-highest bg-white/90'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-outline">
            {t('towns:regionStats.regionLabel')}
          </span>
          <h3 className="text-sm font-extrabold text-on-surface truncate">
            {regionName}
          </h3>
        </div>
        <span
          className={`shrink-0 rounded-sm border px-2 py-0.5 text-[10px] font-bold ${
            hasHub
              ? 'border-brand-secondary/30 bg-brand-secondary-subtle text-brand-secondary'
              : 'border-surface-container-highest bg-surface-container-low text-outline'
          }`}
        >
          {hasHub
            ? t('towns:regionStats.hubCount', { count: towns.length })
            : t('towns:noActiveHub')}
        </span>
      </div>

      {/* Town chips */}
      {hasHub && (
        <div className="mt-2 flex flex-wrap gap-1">
          {towns.map((town) => (
            <span
              key={town.id}
              className="inline-flex items-center gap-1 rounded-sm border border-surface-container-highest bg-surface-container-low px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary-container"
            >
              <MapPin size={10} weight="bold" />
              {town.name} ({town.code})
            </span>
          ))}
        </div>
      )}

      {/* Stats grid */}
      {hasHub ? (
        <div className="mt-3 grid grid-cols-2 gap-1.5">
          <StatItem
            icon={Users}
            label={t('towns:regionStats.members')}
            value={stats.isLoading ? '—' : stats.totalMembers}
          />
          <StatItem
            icon={Student}
            label={t('towns:regionStats.jrs')}
            value={stats.isLoading ? '—' : stats.activeJrCount}
            accentClass="bg-brand-secondary-subtle text-brand-secondary border border-brand-secondary/20"
          />
          <StatItem
            icon={UserCircleGear}
            label={t('towns:regionStats.pcs')}
            value={stats.isLoading ? '—' : stats.activePcCount}
            accentClass="bg-peach-container text-on-peach-container border border-peach-border"
          />
          <StatItem
            icon={CalendarCheck}
            label={t('towns:regionStats.activitiesMonth')}
            value={stats.isLoading ? '—' : stats.activitiesThisMonth}
            accentClass="bg-surface-container text-on-surface-variant border border-surface-container-highest"
          />
        </div>
      ) : (
        <p className="mt-3 text-[11px] text-outline leading-relaxed">
          {t('towns:regionStats.noHubDesc')}
        </p>
      )}

      {/* Pending activations footer */}
      {hasHub && stats.pendingActivationCount > 0 && (
        <div className="mt-2.5 flex items-center gap-1.5 rounded-sm border border-amber-300/60 bg-amber-50 px-2.5 py-1.5 text-[10px] font-bold text-amber-800">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
          {t('towns:regionStats.pendingActivations', {
            count: stats.pendingActivationCount,
          })}
        </div>
      )}
    </div>
  );
}

export const RegionStatsCarousel: React.FC<RegionStatsCarouselProps> = ({
  isoToTowns,
  selectedIso,
  isFrench,
}) => {
  const { t } = useTranslation();
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'start',
    containScroll: 'trimSnaps',
  });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const regions = useMemo(
    () =>
      REGION_ISOS.map((iso) => {
        const cfg = CAMEROON_REGIONS[iso];
        return {
          iso,
          name: isFrench ? cfg.displayNameFr : cfg.displayNameEn,
          towns: isoToTowns[iso] || [],
        };
      }).filter((region) => region.towns.length > 0),
    [isoToTowns, isFrench],
  );

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => {
      setSelectedIndex(emblaApi.selectedScrollSnap());
      setCanScrollPrev(emblaApi.canScrollPrev());
      setCanScrollNext(emblaApi.canScrollNext());
    };
    onSelect();
    emblaApi.on('select', onSelect);
    emblaApi.on('reInit', onSelect);
    return () => {
      emblaApi.off('select', onSelect);
      emblaApi.off('reInit', onSelect);
    };
  }, [emblaApi]);

  // Keep carousel in sync with the selected map region
  useEffect(() => {
    if (!emblaApi || !selectedIso) return;
    const idx = regions.findIndex((r) => r.iso === selectedIso);
    if (idx >= 0 && idx !== emblaApi.selectedScrollSnap()) {
      emblaApi.scrollTo(idx);
    }
  }, [emblaApi, selectedIso, regions]);

  if (regions.length === 0) return null;

  return (
    <div className="absolute right-6 top-1/2 z-20 hidden w-[330px] -translate-y-1/2 flex-col gap-2 md:flex lg:right-8">
      <div className="rounded-sm border border-surface-container-highest bg-white/80 p-3 shadow-xl backdrop-blur-md">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-outline">
            {t('towns:regionStats.title')}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={scrollPrev}
              disabled={!canScrollPrev}
              aria-label={t('common:previous', 'Previous')}
              className="flex h-6 w-6 items-center justify-center rounded-sm text-outline transition hover:bg-surface-container hover:text-on-surface disabled:opacity-30 cursor-pointer"
            >
              <CaretLeft size={14} weight="bold" />
            </button>
            <button
              type="button"
              onClick={scrollNext}
              disabled={!canScrollNext}
              aria-label={t('common:next', 'Next')}
              className="flex h-6 w-6 items-center justify-center rounded-sm text-outline transition hover:bg-surface-container hover:text-on-surface disabled:opacity-30 cursor-pointer"
            >
              <CaretRight size={14} weight="bold" />
            </button>
          </div>
        </div>

        <div className="overflow-hidden" ref={emblaRef}>
          <div className="flex">
            {regions.map((region, index) => (
              <RegionSlide
                key={region.iso}
                towns={region.towns}
                regionName={region.name}
                isSelected={region.iso === selectedIso}
                isActive={index === selectedIndex}
              />
            ))}
          </div>
        </div>

        {/* Dots */}
        <div className="mt-2 flex items-center justify-center gap-1">
          {regions.map((region, i) => (
            <button
              key={region.iso}
              type="button"
              onClick={() => emblaApi?.scrollTo(i)}
              aria-label={region.name}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                i === selectedIndex
                  ? 'w-4 bg-primary-container'
                  : 'w-1.5 bg-surface-container-highest hover:bg-outline'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
