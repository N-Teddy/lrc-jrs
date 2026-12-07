import { useTranslation } from '@jrs/client-core';
import { ActivityStatus } from '@jrs/shared';
import { CalendarBlank, Clock } from '@phosphor-icons/react';
import type React from 'react';
import { DateTimePicker } from '../../../../components';

interface ScheduleSectionProps {
  startDate: string;
  endDate: string;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  minAllowedScheduleDate: string;
  computedStatus: ActivityStatus;
}

export const ScheduleSection: React.FC<ScheduleSectionProps> = ({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  minAllowedScheduleDate,
  computedStatus,
}) => {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-3 pt-3 border-t border-surface-container">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-primary-container" />
        <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
          {t('activities:form.scheduleTiming', 'Schedule & Timing')}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="activity-start-date"
            className="font-bold text-on-surface flex items-center gap-1.5 text-xs"
          >
            <CalendarBlank
              size={14}
              weight="bold"
              className="text-primary-container"
            />
            <span>
              {t('activities:form.startDateTime', 'Start Date & Time')}
            </span>
            <span className="text-primary-container">*</span>
          </label>
          <DateTimePicker
            id="activity-start-date"
            value={startDate}
            onChange={onStartDateChange}
            placeholder={t(
              'activities:form.selectStart',
              'Select start date & time',
            )}
            minDate={minAllowedScheduleDate}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="activity-end-date"
            className="font-bold text-on-surface flex items-center gap-1.5 text-xs"
          >
            <Clock size={14} weight="bold" className="text-outline" />
            <span>{t('activities:form.endDateTime', 'End Date & Time')}</span>
            <span className="text-outline font-normal">
              {t('common:optionalShort', '(Optional)')}
            </span>
          </label>
          <DateTimePicker
            id="activity-end-date"
            value={endDate}
            onChange={onEndDateChange}
            placeholder={t(
              'activities:form.selectEnd',
              'Select end date & time',
            )}
            minDate={
              startDate ? startDate.split('T')[0] : minAllowedScheduleDate
            }
          />
        </div>
      </div>

      {/* Auto-Determined Status Badge */}
      <div className="flex items-center justify-between px-3.5 py-2.5 rounded-md bg-surface-container-low border border-surface-container-highest text-xs">
        <div className="flex items-center gap-2">
          <Clock size={16} weight="bold" className="text-primary-container" />
          <span className="text-on-surface-variant font-medium">
            Status (Auto-calculated by schedule):
          </span>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${
            computedStatus === ActivityStatus.SCHEDULED
              ? 'bg-[#e2f0d9] text-[#276a3c] border-[#b6deb2]'
              : computedStatus === ActivityStatus.IN_PROGRESS
                ? 'bg-[#ffeed9] text-[#934c00] border-[#ffd099]'
                : 'bg-surface-container-low text-on-surface-variant border-surface-container-highest'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              computedStatus === ActivityStatus.SCHEDULED
                ? 'bg-[#276a3c]'
                : computedStatus === ActivityStatus.IN_PROGRESS
                  ? 'bg-[#934c00] animate-pulse'
                  : 'bg-on-surface-variant'
            }`}
          />
          <span>{t(`activities:statuses.${computedStatus}`)}</span>
        </span>
      </div>
    </div>
  );
};
