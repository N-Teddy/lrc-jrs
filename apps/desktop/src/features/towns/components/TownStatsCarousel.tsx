import { queryKeys, useHttp, useTranslation } from '@jrs/client-core';
import type { IActivityStats, IMemberStats, ITown } from '@jrs/shared';
import { CAMEROON_REGIONS, CAMEROON_TOWNS_CONFIG } from '@jrs/shared';
import {
  CalendarCheck,
  CaretLeft,
  CaretRight,
  ChartBar,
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
  accessibleTownIds: Set<string>;
  /** Map of uppercase town code -> region ISO. */
  townToIsoMap: Record<string, string>;
  selectedTownId: string | null;
  selectedIso: string | null;
  isFrench: boolean;
}

interface TownStats {
  /** Undefined when the town's figures are unknown: no access or a failed load. */
  totalMembers?: number;
  activeJrCount?: number;
  activePcCount?: number;
  pendingActivationCount: number;
  activitiesThisMonth?: number;
  isLoading: boolean;
}

function useTownStats(town: ITown, canAccess: boolean): TownStats {
  const http = useHttp();
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  const memberStats = useQuery({
    queryKey: queryKeys.users.stats(town.id),
    queryFn: ({ signal }) =>
      http.get<IMemberStats>('/users/stats', {
        params: { townId: town.id },
        signal,
      }),
    enabled: Boolean(town.id) && canAccess,
    retry: false,
    staleTime: 60_000,
  });

  const activityStats = useQuery({
    queryKey: queryKeys.activities.stats({ townId: town.id, year, month }),
    queryFn: ({ signal }) =>
      http.get<IActivityStats>('/activities/stats', {
        params: { townId: town.id, year, month },
        signal,
      }),
    enabled: Boolean(town.id) && canAccess,
    retry: false,
    staleTime: 60_000,
  });

  const memberData = memberStats.data;
  return {
    totalMembers: memberData?.totalMembers,
    activeJrCount: memberData?.activeJrCount,
    activePcCount: memberData?.activePcCount,
    pendingActivationCount: memberData?.pendingActivationCount ?? 0,
    activitiesThisMonth: activityStats.data?.totalActivities,
    isLoading: memberStats.isLoading || activityStats.isLoading,
  };
}

function LoadingValue() {
  return (
    <span
      className="block h-6 w-12 animate-pulse rounded-sm bg-surface-container-highest"
      aria-hidden="true"
    />
  );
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
    <div className="group relative min-h-24 overflow-hidden rounded-sm border border-surface-container-highest/70 bg-white px-3.5 py-3.5 shadow-[0_1px_2px_rgba(62,42,34,0.04)] transition-colors hover:border-peach-border">
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0 pt-0.5 text-[10px] font-bold uppercase leading-4 tracking-[0.12em] text-outline">
          {label}
        </span>
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-sm ${
            accentClass ??
            'border border-peach-container bg-white text-primary-container'
          }`}
        >
          <IconCmp size={17} weight="bold" />
        </div>
      </div>
      <div className="mt-2 text-2xl font-black leading-none tracking-tight text-on-surface">
        {value}
      </div>
    </div>
  );
}

function getCircularOffset(
  index: number,
  selectedIndex: number,
  slideCount: number,
) {
  if (slideCount <= 1) return 0;

  let offset = index - selectedIndex;
  const halfwayPoint = slideCount / 2;

  if (offset > halfwayPoint) offset -= slideCount;
  if (offset < -halfwayPoint) offset += slideCount;

  return offset;
}

function TownSlide({
  town,
  regionName,
  isSelected,
  isActive,
  orbitOffset,
  canAccess,
}: {
  town: ITown;
  regionName: string;
  isSelected: boolean;
  isActive: boolean;
  orbitOffset: number;
  canAccess: boolean;
}) {
  const { t } = useTranslation();
  const stats = useTownStats(town, canAccess);
  const loadingValue = stats.isLoading ? <LoadingValue /> : null;
  const orbitDistance = Math.min(Math.abs(orbitOffset), 2);
  const orbitDirection = Math.sign(orbitOffset);
  const orbitStyle: React.CSSProperties = {
    opacity: orbitDistance === 0 ? 1 : 1 - orbitDistance * 0.28,
    transform: `translateY(${orbitDistance * 12}px) translateZ(${-orbitDistance * 90}px) rotateY(${-orbitDirection * orbitDistance * 18}deg) scale(${1 - orbitDistance * 0.08})`,
    transformOrigin:
      orbitDirection < 0
        ? 'right center'
        : orbitDirection > 0
          ? 'left center'
          : 'center center',
  };

  return (
    <div className="min-w-0 flex-[0_0_72%] px-2" aria-hidden={!isActive}>
      <div
        className="transition-[transform,opacity] duration-500 ease-out [transform-style:preserve-3d]"
        style={orbitStyle}
      >
        <article
          className={`overflow-hidden rounded-sm border bg-white shadow-[0_14px_35px_rgba(62,42,34,0.08)] transition-colors ${
            isSelected
              ? 'border-primary-container/40'
              : 'border-surface-container-highest'
          } ${canAccess ? '' : 'opacity-50 grayscale'}`}
        >
          <div className="relative overflow-hidden border-b border-surface-container-highest bg-gradient-to-br from-white via-white to-peach-container/60 px-5 py-4">
            <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full border-[18px] border-primary-container/[0.06]" />
            <div className="relative flex items-start justify-between gap-4">
              <div className="min-w-0">
                <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-outline">
                  <MapPin
                    size={12}
                    weight="fill"
                    className="text-primary-container"
                  />
                  {regionName}
                </span>
                <h3 className="mt-1 truncate text-[22px] font-black tracking-tight text-on-surface">
                  {town.name}
                </h3>
                {isSelected && (
                  <span className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-brand-secondary">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-secondary shadow-[0_0_0_3px_rgba(37,145,107,0.12)]" />
                    {t('towns:activeWorkspace')}
                  </span>
                )}
              </div>
              <span className="relative shrink-0 rounded-sm border border-peach-border bg-white/80 px-2.5 py-1.5 font-mono text-xs font-extrabold tracking-wider text-primary-container shadow-sm">
                {town.code}
              </span>
            </div>
          </div>

          <div className="bg-surface-container-low/50 p-3.5">
            <div className="grid grid-cols-2 gap-2.5">
              <StatItem
                icon={Users}
                label={t('towns:regionStats.members')}
                value={loadingValue ?? stats.totalMembers ?? '—'}
              />
              <StatItem
                icon={Student}
                label={t('towns:regionStats.jrs')}
                value={loadingValue ?? stats.activeJrCount ?? '—'}
                accentClass="border border-brand-secondary/20 bg-brand-secondary-subtle text-brand-secondary"
              />
              <StatItem
                icon={UserCircleGear}
                label={t('towns:regionStats.pcs')}
                value={loadingValue ?? stats.activePcCount ?? '—'}
                accentClass="border border-peach-border bg-peach-container text-on-peach-container"
              />
              <StatItem
                icon={CalendarCheck}
                label={t('towns:regionStats.activitiesMonth')}
                value={loadingValue ?? stats.activitiesThisMonth ?? '—'}
                accentClass="border border-surface-container-highest bg-surface-container text-on-surface-variant"
              />
            </div>

            {stats.pendingActivationCount > 0 && (
              <div className="mt-2.5 flex items-center gap-2 rounded-sm border border-amber-300/60 bg-amber-50 px-3 py-2.5 text-[11px] font-bold text-amber-900">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
                </span>
                {t('towns:regionStats.pendingActivations', {
                  count: stats.pendingActivationCount,
                })}
              </div>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}

export const TownStatsCarousel: React.FC<TownStatsCarouselProps> = ({
  towns,
  accessibleTownIds,
  townToIsoMap,
  selectedTownId,
  selectedIso,
  isFrench,
}) => {
  const { t } = useTranslation();
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'center',
    containScroll: false,
    loop: true,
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

  // Keep carousel in sync with the selected map region/town.
  useEffect(() => {
    if (!emblaApi) return;
    let index = -1;
    if (selectedTownId) {
      index = slides.findIndex((slide) => slide.town.id === selectedTownId);
    }
    if (index < 0 && selectedIso) {
      index = slides.findIndex((slide) => slide.iso === selectedIso);
    }
    if (index >= 0 && index !== emblaApi.selectedScrollSnap()) {
      emblaApi.scrollTo(index);
    }
  }, [emblaApi, selectedTownId, selectedIso, slides]);

  if (slides.length === 0) return null;

  return (
    <aside
      className="absolute left-5 top-1/2 z-20 hidden w-[min(680px,64vw)] -translate-y-1/2 md:block lg:left-8 lg:w-[min(720px,58vw)]"
      aria-label={t('towns:regionStats.title')}
    >
      <div className="rounded-sm border border-white/80 bg-white/75 p-3 shadow-[0_24px_70px_rgba(62,42,34,0.16)] ring-1 ring-surface-container-highest/70 backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3 px-2 pb-3 pt-1">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-primary-container text-white shadow-sm">
              <ChartBar size={17} weight="bold" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-xs font-extrabold text-on-surface">
                {t('towns:regionStats.title')}
              </h2>
              <p className="mt-0.5 text-[10px] font-semibold tabular-nums text-outline">
                {String(selectedIndex + 1).padStart(2, '0')} /{' '}
                {String(slides.length).padStart(2, '0')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={scrollPrev}
              disabled={!canScrollPrev}
              aria-label={t('common:previous')}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-surface-container-highest bg-white text-outline shadow-sm transition hover:border-peach-border hover:text-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-container disabled:cursor-not-allowed disabled:opacity-35"
            >
              <CaretLeft size={16} weight="bold" />
            </button>
            <button
              type="button"
              onClick={scrollNext}
              disabled={!canScrollNext}
              aria-label={t('common:next')}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-surface-container-highest bg-white text-outline shadow-sm transition hover:border-peach-border hover:text-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-container disabled:cursor-not-allowed disabled:opacity-35"
            >
              <CaretRight size={16} weight="bold" />
            </button>
          </div>
        </div>

        <div
          className="overflow-hidden [perspective:1200px] [perspective-origin:center_center]"
          ref={emblaRef}
        >
          <div className="flex py-3 [transform-style:preserve-3d]">
            {slides.map((slide, index) => (
              <TownSlide
                key={slide.town.id}
                town={slide.town}
                regionName={slide.regionName}
                isSelected={slide.town.id === selectedTownId}
                isActive={index === selectedIndex}
                orbitOffset={getCircularOffset(
                  index,
                  selectedIndex,
                  slides.length,
                )}
                canAccess={accessibleTownIds.has(slide.town.id)}
              />
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
};
