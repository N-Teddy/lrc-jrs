import { useTranslation } from '@jrs/client-core';
import { type IActivity } from '@jrs/shared';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import type React from 'react';
import { useMemo, useState } from 'react';
import { ActivityCalendarSkeleton } from '../../../components';
import { Button } from '../../../components/Button';
import {
  buildMonthGrid,
  formatShortTime,
  getMonthNames,
  toDateKey,
} from '../../../shared/dates';
import type { ActivityActions } from '../hooks/use-activity-actions';
import { getActivityTypeConfig } from '../utils/activity-ui.utils';
import { ActivityPreviewModal } from './ActivityPreviewModal';

interface ActivityCalendarViewProps {
  activities: IActivity[];
  isLoading: boolean;
  year: number;
  /** January is 1. */
  month: number;
  onMonthChange: (shown: { year: number; month: number }) => void;
  onViewDetails: (activity: IActivity) => void;
  actions: ActivityActions;
}

export const ActivityCalendarView: React.FC<ActivityCalendarViewProps> = ({
  activities,
  isLoading,
  year,
  month,
  onMonthChange,
  onViewDetails,
  actions,
}) => {
  const { t } = useTranslation();
  const [openActivity, setOpenActivity] = useState<IActivity | null>(null);

  const daysOfWeek = useMemo(
    () => [
      t('activities:calendar.days.sun'),
      t('activities:calendar.days.mon'),
      t('activities:calendar.days.tue'),
      t('activities:calendar.days.wed'),
      t('activities:calendar.days.thu'),
      t('activities:calendar.days.fri'),
      t('activities:calendar.days.sat'),
    ],
    [t],
  );

  // Dates roll over, so month 13 is January of the next year.
  const show = (date: Date) =>
    onMonthChange({ year: date.getFullYear(), month: date.getMonth() + 1 });

  // Calendar matrix calculation (Sunday-first, matching daysOfWeek labels)
  const calendarDays = useMemo(
    () => buildMonthGrid(year, month - 1, { weekStartsOn: 0 }),
    [year, month],
  );

  // Group activities by local date (YYYY-MM-DD)
  const activitiesByDate = useMemo(() => {
    const map = new Map<string, IActivity[]>();
    for (const act of activities) {
      try {
        const dateKey = toDateKey(act.startDate);
        if (!dateKey) continue;
        const list = map.get(dateKey) || [];
        list.push(act);
        map.set(dateKey, list);
      } catch {
        // skip invalid dates
      }
    }
    return map;
  }, [activities]);

  const todayKey = toDateKey(new Date()) ?? '';

  if (isLoading) {
    return <ActivityCalendarSkeleton />;
  }

  return (
    <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs overflow-hidden flex flex-col">
      {/* Calendar Header Navigation */}
      <div className="p-4 bg-surface-container-low border-b border-surface-container-highest flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-extrabold text-on-surface tracking-tight">
            {getMonthNames('long')[month - 1]} {year}
          </h2>
          <span className="px-2 py-0.5 rounded bg-white border border-surface-container-highest text-[11px] font-bold text-primary-container">
            {activities.length}{' '}
            {activities.length === 1
              ? t('activities:calendar.activitySingle')
              : t('activities:calendar.activityPlural')}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="md" onClick={() => show(new Date())}>
            {t('activities:calendar.today')}
          </Button>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="md"
              onClick={() => show(new Date(year, month - 2))}
              className="p-1.5 hover:text-on-surface"
              title={t('activities:calendar.prevMonth')}
            >
              <CaretLeft size={16} weight="bold" />
            </Button>
            <Button
              variant="outline"
              size="md"
              onClick={() => show(new Date(year, month))}
              className="p-1.5 hover:text-on-surface"
              title={t('activities:calendar.nextMonth')}
            >
              <CaretRight size={16} weight="bold" />
            </Button>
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
                  const time = formatShortTime(act.startDate);

                  return (
                    <Button
                      variant="custom"
                      key={act.id}
                      onClick={() => setOpenActivity(act)}
                      className={`w-full text-left p-1 rounded text-[11px] font-semibold border truncate transition-colors cursor-pointer flex items-center gap-1 ${typeConfig.badgeBg} ${typeConfig.badgeText} ${typeConfig.badgeBorder} hover:brightness-95 hover:border-primary-container/80 shadow-2xs`}
                      title={`${typeConfig.label}: ${act.title} (${time})`}
                    >
                      <span className="shrink-0 font-mono text-[10px] opacity-80">
                        {time}
                      </span>
                      <span className="truncate">{act.title}</span>
                    </Button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {openActivity && (
        <ActivityPreviewModal
          activity={openActivity}
          onClose={() => setOpenActivity(null)}
          onViewDetails={() => {
            setOpenActivity(null);
            onViewDetails(openActivity);
          }}
          onEdit={
            actions.permissionsFor(openActivity).canEdit
              ? () => {
                  setOpenActivity(null);
                  actions.edit(openActivity);
                }
              : undefined
          }
        />
      )}
    </div>
  );
};
