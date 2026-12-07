import { useTownContext, useTranslation } from '@jrs/client-core';
import { ActivityStatus, type IActivity } from '@jrs/shared';
import {
  Buildings,
  CaretLeft,
  CaretRight,
  Clock,
  Eye,
  MapPin,
  PencilSimple,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { ActivityCalendarSkeleton } from '../../../components';
import {
  formatActivityTime,
  getActivityTypeConfig,
} from '../utils/activity-ui.utils';

interface ActivityCalendarViewProps {
  activities: IActivity[];
  isLoading: boolean;
  selectedYear?: number;
  selectedMonth?: number;
  onMonthChange?: (year: number, month: number) => void;
  onViewDetails: (activity: IActivity) => void;
  onEditActivity: (activity: IActivity) => void;
}

const pad = (n: number) => n.toString().padStart(2, '0');
const formatLocalDateKey = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const ActivityCalendarView: React.FC<ActivityCalendarViewProps> = ({
  activities,
  isLoading,
  selectedYear,
  selectedMonth,
  onMonthChange,
  onViewDetails,
  onEditActivity,
}) => {
  const { t, i18n } = useTranslation();
  const { canWrite, activeTownId } = useTownContext();
  const [currentDate, setCurrentDate] = useState(() => {
    const year = selectedYear ?? 2026;
    const month =
      selectedMonth !== undefined ? selectedMonth - 1 : new Date().getMonth();
    return new Date(year, month, 1);
  });

  // Sync internal state if selectedYear or selectedMonth changes from parent
  useEffect(() => {
    if (selectedYear !== undefined) {
      const targetMonth = selectedMonth !== undefined ? selectedMonth - 1 : 0;
      setCurrentDate((prev) => {
        if (
          prev.getFullYear() !== selectedYear ||
          prev.getMonth() !== targetMonth
        ) {
          return new Date(selectedYear, targetMonth, 1);
        }
        return prev;
      });
    }
  }, [selectedYear, selectedMonth]);

  const [activeActivityModal, setActiveActivityModal] =
    useState<IActivity | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNameRaw = currentDate.toLocaleString(i18n.language || 'default', {
    month: 'long',
  });
  const monthName =
    monthNameRaw.charAt(0).toUpperCase() + monthNameRaw.slice(1);

  const daysOfWeek = useMemo(
    () => [
      t('activities:calendar.days.sun', 'Sun'),
      t('activities:calendar.days.mon', 'Mon'),
      t('activities:calendar.days.tue', 'Tue'),
      t('activities:calendar.days.wed', 'Wed'),
      t('activities:calendar.days.thu', 'Thu'),
      t('activities:calendar.days.fri', 'Fri'),
      t('activities:calendar.days.sat', 'Sat'),
    ],
    [t],
  );

  const handlePrevMonth = () => {
    const newDate = new Date(year, month - 1, 1);
    setCurrentDate(newDate);
    onMonthChange?.(newDate.getFullYear(), newDate.getMonth() + 1);
  };

  const handleNextMonth = () => {
    const newDate = new Date(year, month + 1, 1);
    setCurrentDate(newDate);
    onMonthChange?.(newDate.getFullYear(), newDate.getMonth() + 1);
  };

  const handleToday = () => {
    const now = new Date();
    const newDate = new Date(now.getFullYear(), now.getMonth(), 1);
    setCurrentDate(newDate);
    onMonthChange?.(newDate.getFullYear(), newDate.getMonth() + 1);
  };

  // Calendar matrix calculation
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    const days: {
      date: Date;
      isCurrentMonth: boolean;
      dayNumber: number;
      dateKey: string;
    }[] = [];

    // Previous month padding
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthDays - i);
      days.push({
        date: d,
        isCurrentMonth: false,
        dayNumber: prevMonthDays - i,
        dateKey: formatLocalDateKey(d),
      });
    }

    // Current month days
    for (let i = 1; i <= totalDaysInMonth; i++) {
      const d = new Date(year, month, i);
      days.push({
        date: d,
        isCurrentMonth: true,
        dayNumber: i,
        dateKey: formatLocalDateKey(d),
      });
    }

    // Next month padding to complete 35 or 42 cells
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(year, month + 1, i);
      days.push({
        date: d,
        isCurrentMonth: false,
        dayNumber: i,
        dateKey: formatLocalDateKey(d),
      });
    }

    return days;
  }, [year, month]);

  // Group activities by local date (YYYY-MM-DD)
  const activitiesByDate = useMemo(() => {
    const map = new Map<string, IActivity[]>();
    for (const act of activities) {
      try {
        const d = new Date(act.startDate);
        const dateKey = formatLocalDateKey(d);
        const list = map.get(dateKey) || [];
        list.push(act);
        map.set(dateKey, list);
      } catch {
        // skip invalid dates
      }
    }
    return map;
  }, [activities]);

  const todayKey = formatLocalDateKey(new Date());

  if (isLoading) {
    return <ActivityCalendarSkeleton />;
  }

  return (
    <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs overflow-hidden flex flex-col">
      {/* Calendar Header Navigation */}
      <div className="p-4 bg-surface-container-low border-b border-surface-container-highest flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-extrabold text-on-surface tracking-tight">
            {monthName} {year}
          </h2>
          <span className="px-2 py-0.5 rounded bg-white border border-surface-container-highest text-[11px] font-bold text-primary-container">
            {activities.length}{' '}
            {activities.length === 1
              ? t('activities:calendar.activitySingle', 'Activity')
              : t('activities:calendar.activityPlural', 'Activities')}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToday}
            className="px-3 py-1.5 rounded-md bg-white border border-surface-container-highest text-xs font-bold text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
          >
            {t('activities:calendar.today', 'Today')}
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-md bg-white border border-surface-container-highest text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
              title="Previous Month"
            >
              <CaretLeft size={16} weight="bold" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-md bg-white border border-surface-container-highest text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
              title="Next Month"
            >
              <CaretRight size={16} weight="bold" />
            </button>
          </div>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 border-b border-surface-container-highest bg-surface-container-low/50 text-center text-[11px] font-bold uppercase tracking-wider text-outline">
        {daysOfWeek.map((day) => (
          <div
            key={day}
            className="py-2.5 border-r last:border-r-0 border-surface-container-highest"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 divide-x divide-y divide-surface-container-highest border-b border-surface-container-highest">
        {calendarDays.map((cell) => {
          const isToday = cell.dateKey === todayKey;
          const dayActivities = activitiesByDate.get(cell.dateKey) || [];

          return (
            <div
              key={cell.dateKey}
              className={`min-h-[110px] p-1.5 flex flex-col justify-between transition-colors overflow-hidden ${
                cell.isCurrentMonth
                  ? isToday
                    ? 'bg-peach-container/15'
                    : 'bg-white hover:bg-surface-container-low/30'
                  : 'bg-surface-container-low/40 text-outline/60'
              }`}
            >
              {/* Day Header */}
              <div className="flex items-center justify-between mb-1">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    isToday
                      ? 'bg-primary-container text-white shadow-2xs'
                      : cell.isCurrentMonth
                        ? 'text-on-surface'
                        : 'text-outline/50'
                  }`}
                >
                  {cell.dayNumber}
                </span>

                {dayActivities.length > 0 && (
                  <span className="text-[10px] font-bold text-primary-container">
                    {dayActivities.length}
                  </span>
                )}
              </div>

              {/* Day Activities List */}
              <div className="flex flex-col gap-1 overflow-y-auto max-h-[85px] overflow-x-hidden [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                {dayActivities.map((act) => {
                  const typeConfig = getActivityTypeConfig(act.activityType, t);
                  const time = formatActivityTime(act.startDate);

                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => setActiveActivityModal(act)}
                      className={`w-full text-left p-1 rounded text-[11px] font-semibold border truncate transition-colors cursor-pointer flex items-center gap-1 ${typeConfig.badgeBg} ${typeConfig.badgeText} ${typeConfig.badgeBorder} hover:brightness-95 hover:border-primary-container/80 shadow-2xs`}
                      title={`${typeConfig.label}: ${act.title} (${time})`}
                    >
                      <span className="shrink-0 font-mono text-[10px] opacity-80">
                        {time}
                      </span>
                      <span className="truncate">{act.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Activity Details Popover / Modal on Click */}
      {activeActivityModal &&
        (() => {
          const modalTypeConfig = getActivityTypeConfig(
            activeActivityModal.activityType,
            t,
          );
          const ModalTypeIcon = modalTypeConfig.icon;
          const isHostTown =
            !activeTownId ||
            activeTownId ===
              (activeActivityModal.hostTownId || activeActivityModal.townId);
          const isParticipating = Boolean(
            activeTownId &&
              !isHostTown &&
              activeActivityModal.includedTownIds?.includes(activeTownId),
          );
          return (
            <div className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[1px] flex items-center justify-center p-4">
              <div className="bg-white rounded-xl border border-surface-container-highest shadow-xl max-w-md w-full p-6 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border w-fit ${modalTypeConfig.badgeBg} ${modalTypeConfig.badgeText} ${modalTypeConfig.badgeBorder}`}
                      >
                        <ModalTypeIcon size={12} weight="bold" />
                        <span>{modalTypeConfig.label}</span>
                      </span>

                      {/* Inter-villes / Participating Towns Chip */}
                      {isParticipating && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border bg-brand-secondary-subtle text-brand-secondary border-secondary-container">
                          <Buildings size={11} weight="bold" />
                          <span>
                            {t(
                              'activities:detail.interTownHost',
                              'Inter-Town · Host: {{host}}',
                              {
                                host:
                                  activeActivityModal.hostTown?.name ||
                                  activeActivityModal.town?.name ||
                                  t('activities:detail.otherHost', 'Other'),
                              },
                            )}
                          </span>
                        </span>
                      )}
                      {!isParticipating &&
                        (activeActivityModal.includedTownIds?.length ?? 0) >
                          0 && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border bg-surface-container-low text-primary-container border-surface-container-highest">
                            <Buildings size={11} weight="duotone" />
                            <span>
                              +{activeActivityModal.includedTownIds?.length}{' '}
                              {activeActivityModal.includedTownIds?.length === 1
                                ? t(
                                    'activities:interTown.singleTown',
                                    'participating city',
                                  )
                                : t(
                                    'activities:interTown.multipleTowns',
                                    'participating cities',
                                  )}
                            </span>
                          </span>
                        )}
                    </div>

                    <h3 className="text-base font-bold text-on-surface leading-snug">
                      {activeActivityModal.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveActivityModal(null)}
                    className="p-1 rounded-md hover:bg-surface-container-low text-outline hover:text-on-surface cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                {activeActivityModal.notes && (
                  <p className="text-xs text-on-surface-variant bg-surface-container-low p-3 rounded-md border border-surface-container-highest">
                    {activeActivityModal.notes}
                  </p>
                )}

                <div className="flex flex-col gap-2 text-xs text-on-surface">
                  <div className="flex items-center gap-2">
                    <Clock
                      size={16}
                      weight="bold"
                      className="text-primary-container"
                    />
                    <span>
                      {new Date(activeActivityModal.startDate).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin
                      size={16}
                      weight="fill"
                      className="text-brand-secondary"
                    />
                    <span>{activeActivityModal.town?.name || 'Local'} Hub</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-surface-container-highest">
                  <button
                    type="button"
                    onClick={() => {
                      const act = activeActivityModal;
                      setActiveActivityModal(null);
                      onViewDetails(act);
                    }}
                    className="flex-1 py-2 px-3 rounded-md bg-primary-container text-white hover:bg-brand-primary-hover font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Eye size={16} weight="bold" />
                    <span>{t('activities:card.details', 'Details')}</span>
                  </button>

                  {canWrite &&
                    activeActivityModal.status !== ActivityStatus.COMPLETED &&
                    new Date(activeActivityModal.endDate).getTime() >=
                      Date.now() && (
                      <button
                        type="button"
                        onClick={() => {
                          const act = activeActivityModal;
                          setActiveActivityModal(null);
                          onEditActivity(act);
                        }}
                        className="py-2 px-3 rounded-md bg-surface-container-low border border-surface-container-highest text-on-surface-variant hover:text-on-surface font-bold text-xs transition-colors cursor-pointer flex items-center gap-1"
                      >
                        <PencilSimple size={15} weight="bold" />
                        <span>{t('common:edit', 'Edit')}</span>
                      </button>
                    )}
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
};
