import { useTranslation } from '@jrs/client-core';
import {
  ActivityStatus,
  ActivityType,
  type IActivity,
  type ITown,
} from '@jrs/shared';
import {
  CalendarPlus,
  Info,
  MapPin,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { CustomSelect, type SelectOption } from '../../../components';
import { AppModal } from '../../../components/AppModal';
import {
  computeActivityStatus,
  getMinAllowedScheduleDate,
  toDateTimeLocalString,
  validateActivityForm,
} from './activity-form/activity-form.utils';
import { IncludedTownsPicker } from './activity-form/IncludedTownsPicker';
import { ScheduleSection } from './activity-form/ScheduleSection';

interface ActivityFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialActivity?: IActivity | null;
  towns: ITown[];
  activeTownId?: string;
  onSubmit: (data: {
    title: string;
    activityType: ActivityType;
    startDate: string;
    endDate?: string;
    townId: string;
    includedTownIds?: string[];
    notes?: string;
    status?: ActivityStatus;
    changeReason?: string;
  }) => Promise<void>;
  isSubmitting: boolean;
}

export const ActivityFormModal: React.FC<ActivityFormModalProps> = ({
  isOpen,
  onClose,
  initialActivity,
  towns,
  activeTownId,
  onSubmit,
  isSubmitting,
}) => {
  const { t } = useTranslation();
  const isEditing = Boolean(initialActivity);
  const isCompleted = initialActivity?.status === ActivityStatus.COMPLETED;

  const [title, setTitle] = useState('');
  const [activityType, setActivityType] = useState<ActivityType>(
    ActivityType.MONTHLY_MEETING,
  );
  const [townId, setTownId] = useState('');
  const [includedTownIds, setIncludedTownIds] = useState<string[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Auto-determine activity status based on date/time schedule
  const computedStatus = useMemo<ActivityStatus>(
    () => computeActivityStatus(startDate, endDate),
    [startDate, endDate],
  );

  // Backlog rule: Grace window for scheduling activities in past months
  const minAllowedScheduleDate = useMemo(() => getMinAllowedScheduleDate(), []);

  // Populate or reset form fields
  useEffect(() => {
    if (initialActivity) {
      setTitle(initialActivity.title || '');
      setActivityType(
        initialActivity.activityType || ActivityType.MONTHLY_MEETING,
      );
      setTownId(initialActivity.townId || activeTownId || '');
      setIncludedTownIds(initialActivity.includedTownIds || []);
      setStartDate(toDateTimeLocalString(initialActivity.startDate));
      setEndDate(toDateTimeLocalString(initialActivity.endDate));
      setChangeReason('');
    } else {
      setTitle('');
      setActivityType(ActivityType.MONTHLY_MEETING);
      const defaultTown = activeTownId || (towns[0]?.id ?? '');
      setTownId(defaultTown);
      setIncludedTownIds([]);
      // Default to today at 09:00
      const now = new Date();
      now.setHours(9, 0, 0, 0);
      setStartDate(toDateTimeLocalString(now.toISOString()));
      const later = new Date(now);
      later.setHours(12, 0, 0, 0);
      setEndDate(toDateTimeLocalString(later.toISOString()));
      setChangeReason('');
    }
    setError(null);
  }, [initialActivity, activeTownId, towns]);

  const isDirty = useMemo(() => {
    if (!isEditing || !initialActivity) return true;
    if (title.trim() !== (initialActivity.title || '')) return true;
    if (activityType !== initialActivity.activityType) return true;
    if (townId !== (initialActivity.townId || '')) return true;
    const initialIncluded = initialActivity.includedTownIds || [];
    if (
      initialIncluded.length !== includedTownIds.length ||
      !initialIncluded.every((id) => includedTownIds.includes(id))
    ) {
      return true;
    }
    if (startDate !== toDateTimeLocalString(initialActivity.startDate))
      return true;
    if (endDate !== toDateTimeLocalString(initialActivity.endDate)) return true;
    if (changeReason.trim() !== '') return true;
    return false;
  }, [
    isEditing,
    initialActivity,
    title,
    activityType,
    townId,
    includedTownIds,
    startDate,
    endDate,
    changeReason,
  ]);

  const activityTypeOptions: SelectOption<ActivityType>[] = [
    {
      value: ActivityType.MONTHLY_MEETING,
      label: t('activities:types.MONTHLY_MEETING'),
    },
    {
      value: ActivityType.SERVICE,
      label: t('activities:types.SERVICE'),
    },
    {
      value: ActivityType.CONFERENCE,
      label: t('activities:types.CONFERENCE'),
    },
    {
      value: ActivityType.RECREATIONAL,
      label: t('activities:types.RECREATIONAL'),
    },
    {
      value: ActivityType.CAUSERIE,
      label: t('activities:types.CAUSERIE'),
    },
    {
      value: ActivityType.JPO,
      label: t('activities:types.JPO'),
    },
    {
      value: ActivityType.AG,
      label: t('activities:types.AG'),
    },
  ];

  const townOptions: SelectOption<string>[] = towns.map((town) => ({
    value: town.id,
    label: `${town.name} (${town.code})`,
  }));

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validationError = validateActivityForm({
      title,
      townId,
      startDate,
      endDate,
      isEditing,
      isCompleted,
      changeReason,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    const startIso = new Date(startDate).toISOString();
    const endIso = endDate ? new Date(endDate).toISOString() : undefined;

    try {
      await onSubmit({
        title: title.trim(),
        activityType,
        townId,
        includedTownIds: includedTownIds.filter((id) => id !== townId),
        startDate: startIso,
        endDate: endIso,
        ...(isEditing
          ? {
              status: computedStatus,
              changeReason: changeReason.trim(),
            }
          : {}),
      });
      onClose();
    } catch {
      // HttpService displays the localized API error.
    }
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      overlayClassName="fixed inset-0 z-50 bg-text-primary/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
      panelClassName="relative w-full max-w-2xl bg-white rounded-xl border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]"
    >
      {/* Header */}
      <div className="px-6 py-5 flex items-start justify-between border-b border-surface-container bg-[#faf8f6]/50">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-on-primary-container border border-peach-container flex items-center justify-center text-primary-container shrink-0 shadow-xs">
            <CalendarPlus size={22} weight="duotone" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-on-surface">
                {isEditing
                  ? t('activities:editActivity')
                  : t('activities:createActivity')}
              </h2>
              {isEditing && (
                <span className="px-2 py-0.5 rounded-md bg-surface-container-low border border-surface-container-highest text-[10px] font-mono font-bold text-outline">
                  #{initialActivity?.id.slice(-6).toUpperCase()}
                </span>
              )}
            </div>
            <p className="text-xs text-outline">
              {isEditing
                ? 'Update gathering details, schedule, or notes'
                : 'Define meeting details, hub, and schedule for community members'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-md bg-surface-container-low text-outline hover:text-on-surface hover:bg-surface-container flex items-center justify-center transition-colors cursor-pointer"
        >
          <X size={16} />
        </button>
      </div>

      {/* Scrollable Form Body */}
      <form
        onSubmit={handleSubmit}
        className="overflow-y-auto p-7 pb-28 flex flex-col gap-6 text-xs text-on-surface"
      >
        {isCompleted && (
          <div className="p-3.5 bg-error-container border border-peach-border rounded-md text-error flex items-center gap-2.5 font-semibold">
            <WarningCircle size={20} weight="fill" className="shrink-0" />
            <span>
              {t(
                'activities:form.completedLocked',
                'This activity has already taken place and is marked as Completed. Completed activities cannot be modified.',
              )}
            </span>
          </div>
        )}

        {error && (
          <div className="p-3.5 bg-error-container border border-peach-border rounded-md text-error flex items-center gap-2 font-semibold">
            <WarningCircle size={18} weight="fill" className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Activity Core Details */}
        <div className="flex flex-col gap-4">
          {/* Title */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="activity-title-input"
                className="font-bold text-on-surface"
              >
                Activity Title <span className="text-primary-container">*</span>
              </label>
              <span className="text-[11px] text-outline">
                {title.length} / 80 characters
              </span>
            </div>
            <input
              id="activity-title-input"
              type="text"
              maxLength={80}
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t(
                'activities:form.titlePlaceholder',
                'e.g. Monthly Coordination Meeting & Workshop',
              )}
              className="w-full h-10 px-3.5 bg-surface-container-low focus:bg-white text-xs text-on-surface rounded-md border border-surface-container-highest focus:border-primary-container outline-none transition-all font-medium"
            />
          </div>

          {/* Category & Town Hub (2 Columns Layout) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            <div className="flex flex-col gap-2">
              <label
                htmlFor="activity-category"
                className="font-bold text-on-surface"
              >
                Official Activity Category{' '}
                <span className="text-primary-container">*</span>
              </label>
              <CustomSelect<ActivityType>
                id="activity-category"
                value={activityType}
                onChange={setActivityType}
                options={activityTypeOptions}
                variant="form"
                size="md"
                className="w-full"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="activity-town"
                className="font-bold text-on-surface flex items-center gap-1.5"
              >
                <MapPin
                  size={14}
                  weight="fill"
                  className="text-brand-secondary"
                />
                <span>{t('activities:form.hostTown', 'Host Town Hub')}</span>
                <span className="text-primary-container">*</span>
              </label>
              <CustomSelect<string>
                id="activity-town"
                value={townId}
                onChange={(val) => {
                  setTownId(val);
                  setIncludedTownIds((prev) => prev.filter((id) => id !== val));
                }}
                options={townOptions}
                variant="form"
                size="md"
                className="w-full"
              />
            </div>

            {/* Associated Participating Towns (Inter-Town Coordination) */}
            <IncludedTownsPicker
              towns={towns}
              hostTownId={townId}
              includedTownIds={includedTownIds}
              setIncludedTownIds={setIncludedTownIds}
            />
          </div>
        </div>

        {/* SECTION: Schedule & Timing */}
        <ScheduleSection
          startDate={startDate}
          endDate={endDate}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
          minAllowedScheduleDate={minAllowedScheduleDate}
          computedStatus={computedStatus}
        />

        {/* SECTION: Audit & Revision Reason (Required if Editing) */}
        {isEditing && (
          <div className="flex flex-col gap-2 p-4 bg-surface-container-low rounded-md border border-surface-container-highest">
            <label
              htmlFor="activity-change-reason-input"
              className="flex items-center gap-1.5 text-xs font-bold text-primary-container"
            >
              <Info size={16} weight="bold" />
              <span>
                {t(
                  'activities:form.changeReason',
                  'Documented Change Reason (Audit Log) *',
                )}
              </span>
            </label>
            <p className="text-[11px] text-outline">
              {t(
                'activities:form.changeReasonDesc',
                'Required by Inter-Hub audit standards. State why the dates, status, or scope were altered.',
              )}
            </p>
            <input
              id="activity-change-reason-input"
              type="text"
              value={changeReason}
              onChange={(e) => setChangeReason(e.target.value)}
              placeholder={t(
                'activities:form.changeReasonPlaceholder',
                'e.g. Rescheduled due to diocesan retreat.',
              )}
              className="w-full h-10 px-3.5 rounded-md bg-white border border-surface-container-highest focus:border-primary-container text-xs outline-none transition-all font-medium mt-1"
            />
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-container">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-md border border-surface-container-highest text-xs font-bold text-on-surface-variant hover:bg-surface-container-low transition-colors cursor-pointer"
          >
            {t('common:cancel')}
          </button>

          <button
            type="submit"
            disabled={isSubmitting || isCompleted || (isEditing && !isDirty)}
            title={
              isCompleted
                ? 'Completed activities cannot be modified'
                : isEditing && !isDirty
                  ? 'No changes detected'
                  : undefined
            }
            className="px-5 py-2 rounded-md bg-primary-container hover:bg-brand-primary-hover text-white font-bold text-xs shadow-xs active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              <span>
                {isEditing ? 'Save & Reschedule' : 'Schedule Activity'}
              </span>
            )}
          </button>
        </div>
      </form>
    </AppModal>
  );
};
