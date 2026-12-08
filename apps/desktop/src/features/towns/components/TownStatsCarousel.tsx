import { queryKeys, useHttp, useTranslation } from '@jrs/client-core';
import type { IActivityStats, IMemberStats, ITown } from '@jrs/shared';
import { CAMEROON_REGIONS, CAMEROON_TOWNS_CONFIG } from '@jrs/shared';
import {
  CalendarCheck,
  CaretLeft,
  CaretRight,
  MapPin,
  Student,
  UserCircleGear,
  Users,
} from '@phosphor-icons/react';
import { useQuery } from '@tanstack/react-query';
import useEmblaCarousel from 'embla-carousel-react';
import type React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';

interface TownStatsCarouselProps {
  towns: ITown[];
  /** Map of uppercase town code -> region ISO. */
  townToIsoMap: Record<string, string>;
  selectedTownId: string | null;
  selectedIso: string | null;
  isFrench: boolean;
}

interface TownStats {
  totalMembers: number;
  activeJrCount: number;
  activePcCount: number;
  pendingActivationCount: number;
  activitiesThisMonth: number;
  isLoading: boolean;
}

function useTownStats(town: ITown): TownStats {
  const http = useHttp();
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const memberStats = useQuery({
    queryKey: queryKeys.users.stats(town.id),
    queryFn: () =>
      http.get<IMemberStats>('/users/stats', {
        params: { townId: town.id },
      }),
    enabled: Boolean(town.id),
    retry: false,
    staleTime: 60_000,
  });

  const activityStats = useQuery({
    queryKey: queryKeys.activities.stats({ townId: town.id, year, month }),
    queryFn: () =>
      http.get<IActivityStats>('/activities/stats', {
        params: { townId: town.id, year, month },
      }),
    enabled: Boolean(town.id),
    retry: false,
    staleTime: 60_000,
  });

  const memberData = memberStats.data;
  return {
    totalMembers: memberData?.totalMembers ?? 0,
    activeJrCount: memberData?.activeJrCount ?? 0,
    activePcCount: memberData?.activePcCount ?? 0,
    pendingActivationCount: memberData?.pendingActivationCount ?? 0,
    activitiesThisMonth: activityStats.data?.totalActivities ?? 0,
    isLoading: memberStats.isLoading || activityStats.isLoading,
  };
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
    <div className="flex items-center gap-3 rounded-sm border border-surface-container-highest/70 bg-surface-container-low/60 px-3.5 py-3">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-sm ${
          accentClass ??
          'border border-peach-container bg-white text-primary-container'
        }`}
      >
        <IconCmp size={20} weight="bold" />
      </div>
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-[10px] font-bold uppercase tracking-wider text-outline">
          {label}
        </span>
        <span className="text-xl font-extrabold leading-tight text-on-surface">
          {value}
        </span>
      </div>
    </div>
  );
}

function TownSlide({
  town,
  regionName,
  isSelected,
  isActive,
}: {
  town: ITown;
  regionName: string;
  isSelected: boolean;
  isActive: boolean;
}) {
  const { t } = useTranslation();
  const stats = useTownStats(town);

  return (
    <div
      className={`mx-2 w-[320px] shrink-0 origin-center rounded-sm border p-5 shadow-sm transition-all duration-300 sm:w-[350px] ${
        isActive ? 'scale-100' : 'scale-[0.93] opacity-80'
      } ${
        isSelected
          ? 'border-primary-container/50 bg-white shadow-lg'
          : 'border-surface-container-highest bg-white/90'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-outline">
            <MapPin size={11} weight="bold" />
            {regionName}
          </span>
          <h3 className="mt-0.5 truncate text-lg font-extrabold text-on-surface">
            {town.name}
          </h3>
        </div>
        <span className="shrink-0 rounded-sm border border-surface-container-highest bg-surface-container-low px-2 py-1 font-mono text-[11px] font-bold text-primary-container">
          {town.code}
        </span>
      </div>

      {/* Stats grid */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <StatItem
          icon={Users}
          label={t('towns:regionStats.members')}
          value={stats.isLoading ? '—' : stats.totalMembers}
        />
        <StatItem
          icon={Student}
          label={t('towns:regionStats.jrs')}
          value={stats.isLoading ? '—' : stats.activeJrCount}
          accentClass="border-brand-secondary/20 bg-brand-secondary-subtle text-brand-secondary"
        />
        <StatItem
          icon={UserCircleGear}
          label={t('towns:regionStats.pcs')}
          value={stats.isLoading ? '—' : stats.activePcCount}
          accentClass="border-peach-border bg-peach-container text-on-peach-container"
        />
        <StatItem
          icon={CalendarCheck}
          label={t('towns:regionStats.activitiesMonth')}
          value={stats.isLoading ? '—' : stats.activitiesThisMonth}
          accentClass="border-surface-container-highest bg-surface-container text-on-surface-variant"
        />
      </div>

      {/* Pending activations footer */}
      {stats.pendingActivationCount > 0 && (
        <div className="mt-3 flex items-center gap-1.5 rounded-sm border border-amber-300/60 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-800">
          <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
          {t('towns:regionStats.pendingActivations', {
            count: stats.pendingActivationCount,
          })}
        </div>
      )}
    </div>
  );
}

export const TownStatsCarousel: React.FC<TownStatsCarouselProps> = ({
  towns,
  townToIsoMap,
  selectedTownId,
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

  const slides = useMemo(
    () =>
      towns.map((town) => {
        const code = town.code.toUpperCase();
        const iso =
          townToIsoMap[code] || CAMEROON_TOWNS_CONFIG[code]?.regionIso || null;
        const regionConfig = iso ? CAMEROON_REGIONS[iso] : null;
        return {
          town,
          iso,
          regionName: regionConfig
            ? isFrench
              ? regionConfig.displayNameFr
              : regionConfig.displayNameEn
            : '',
        };
      }),
    [towns, townToIsoMap, isFrench],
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

  // Keep carousel in sync with the selected map region/town
  useEffect(() => {
    if (!emblaApi) return;
    let idx = -1;
    if (selectedTownId) {
      idx = slides.findIndex((s) => s.town.id === selectedTownId);
    }
    if (idx < 0 && selectedIso) {
      idx = slides.findIndex((s) => s.iso === selectedIso);
    }
    if (idx >= 0 && idx !== emblaApi.selectedScrollSnap()) {
      emblaApi.scrollTo(idx);
    }
  }, [emblaApi, selectedTownId, selectedIso, slides]);

  if (slides.length === 0) return null;

  return (
    <div className="absolute right-6 top-1/2 z-20 hidden w-[360px] -translate-y-1/2 flex-col gap-2 md:flex lg:right-8">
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
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm text-outline transition hover:bg-surface-container hover:text-on-surface disabled:opacity-30"
            >
              <CaretLeft size={16} weight="bold" />
            </button>
            <button
              type="button"
              onClick={scrollNext}
              disabled={!canScrollNext}
              aria-label={t('common:next', 'Next')}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm text-outline transition hover:bg-surface-container hover:text-on-surface disabled:opacity-30"
            >
              <CaretRight size={16} weight="bold" />
            </button>
          </div>
        </div>

        <div className="overflow-hidden py-1" ref={emblaRef}>
          <div className="flex">
            {slides.map((slide, index) => (
              <TownSlide
                key={slide.town.id}
                town={slide.town}
                regionName={slide.regionName}
                isSelected={slide.town.id === selectedTownId}
                isActive={index === selectedIndex}
              />
            ))}
          </div>
        </div>

        {/* Dots */}
        <div className="mt-2 flex items-center justify-center gap-1.5">
          {slides.map((slide, i) => (
            <button
              key={slide.town.id}
              type="button"
              onClick={() => emblaApi?.scrollTo(i)}
              aria-label={slide.town.name}
              className={`h-1.5 cursor-pointer rounded-full transition-all ${
                i === selectedIndex
                  ? 'w-5 bg-primary-container'
                  : 'w-1.5 bg-surface-container-highest hover:bg-outline'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
