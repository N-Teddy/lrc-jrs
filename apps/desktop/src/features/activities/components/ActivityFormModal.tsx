import { useTranslation } from '@jrs/client-core';
import {
  ActivityStatus,
  ActivityType,
  type IActivity,
  type ITown,
} from '@jrs/shared';
import {
  Buildings,
  CalendarBlank,
  CalendarPlus,
  Check,
  CheckCircle,
  Clock,
  Info,
  MapPin,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  CustomSelect,
  DateTimePicker,
  type SelectOption,
} from '../../../components';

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

// Convert ISO string to format suitable for DateTimePicker: YYYY-MM-DDTHH:mm
function toDateTimeLocalString(isoString?: string): string {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return '';
  }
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
  const computedStatus = useMemo<ActivityStatus>(() => {
    if (!startDate) return ActivityStatus.SCHEDULED;
    const now = new Date();
    const s = new Date(startDate);
    const e = endDate ? new Date(endDate) : s;
    if (now < s) return ActivityStatus.SCHEDULED;
    if (now >= s && now <= e) return ActivityStatus.IN_PROGRESS;
    return ActivityStatus.COMPLETED;
  }, [startDate, endDate]);

  // Backlog rule: Grace window for scheduling activities in past months
  // Day 1-14: allow from 1st of previous month; Day > 14: allow only from 1st of current month
  const minAllowedScheduleDate = useMemo(() => {
    const now = new Date();
    const currentDay = now.getDate();
    const minDateObj =
      currentDay <= 14
        ? new Date(now.getFullYear(), now.getMonth() - 1, 1)
        : new Date(now.getFullYear(), now.getMonth(), 1);

    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${minDateObj.getFullYear()}-${pad(minDateObj.getMonth() + 1)}-${pad(minDateObj.getDate())}`;
  }, []);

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

  const townOptions: SelectOption<string>[] = towns.map((t) => ({
    value: t.id,
    label: `${t.name} (${t.code})`,
  }));

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isCompleted) {
      setError('Completed activities cannot be modified.');
      return;
    }

    if (!title.trim()) {
      setError('Activity title is required.');
      return;
    }

    if (!townId) {
      setError('Please select a host town.');
      return;
    }

    if (!startDate) {
      setError('Start date and time are required.');
      return;
    }

    const parsedStart = new Date(startDate);
    const now = new Date();
    const currentMonthStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      1,
      0,
      0,
      0,
      0,
    );

    if (parsedStart < currentMonthStart) {
      const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
      const monthsDiff =
        (now.getFullYear() - parsedStart.getFullYear()) * 12 +
        (now.getMonth() - parsedStart.getMonth());

      if (monthsDiff !== 1 || parsedStart < twoWeeksAgo) {
        setError(
          'Activities cannot be scheduled for past months, except within the 14-day grace window into the previous month.',
        );
        return;
      }
    }

    const startIso = parsedStart.toISOString();
    const endIso = endDate ? new Date(endDate).toISOString() : undefined;

    if (endIso && new Date(endIso) < new Date(startIso)) {
      setError('End date/time cannot be before start date/time.');
      return;
    }

    if (isEditing && !changeReason.trim()) {
      setError(
        'Please provide a documented reason for this update or reschedule.',
      );
      return;
    }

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
    <div
      className="fixed inset-0 z-50 bg-text-primary/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-white rounded-xl border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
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
                This activity has already taken place and is marked as
                Completed. Completed activities cannot be modified.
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
                  Activity Title{' '}
                  <span className="text-primary-container">*</span>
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
                placeholder="e.g. Monthly Coordination Meeting & Workshop"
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
                  <span>Host Town Hub</span>
                  <span className="text-primary-container">*</span>
                </label>
                <CustomSelect<string>
                  id="activity-town"
                  value={townId}
                  onChange={(val) => {
                    setTownId(val);
                    setIncludedTownIds((prev) =>
                      prev.filter((id) => id !== val),
                    );
                  }}
                  options={townOptions}
                  variant="form"
                  size="md"
                  className="w-full"
                />
              </div>

              {/* Associated Participating Towns (Inter-Town Coordination) */}
              <div className="sm:col-span-2 rounded-lg border border-[#e8dfd8] bg-gradient-to-br from-[#faf8f6] via-[#fdfcfb] to-[#f7f2ef] p-4 sm:p-4.5 flex flex-col gap-3 shadow-2xs">
                {/* Header Row */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-md bg-[#fff0eb] border border-peach-container text-primary-container flex items-center justify-center shrink-0 shadow-2xs">
                      <Buildings size={16} weight="duotone" />
                    </div>
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-on-surface">
                          Associated Participating Towns
                        </span>
                        {includedTownIds.length > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-brand-secondary-subtle text-success-text border border-secondary-container animate-in fade-in zoom-in-95 duration-150">
                            <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary" />
                            <span>
                              {includedTownIds.length}{' '}
                              {includedTownIds.length === 1
                                ? 'ville sélectionnée'
                                : 'villes sélectionnées'}
                            </span>
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold text-outline bg-white border border-surface-container-highest px-1.5 py-0.5 rounded-md">
                            Optional
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-outline">
                        Allow other town chapters to view and participate in
                        this event
                      </span>
                    </div>
                  </div>

                  {towns.filter((t) => t.id !== townId).length > 0 && (
                    <div className="flex items-center gap-1.5 bg-white border border-surface-container-highest rounded-md p-0.5 shadow-2xs">
                      <button
                        type="button"
                        onClick={() =>
                          setIncludedTownIds(
                            towns
                              .filter((t) => t.id !== townId)
                              .map((t) => t.id),
                          )
                        }
                        className="px-2 py-1 rounded text-[11px] font-bold text-primary-container hover:bg-on-primary-container transition-colors cursor-pointer"
                      >
                        Select all
                      </button>
                      <span className="text-surface-container-highest">·</span>
                      <button
                        type="button"
                        onClick={() => setIncludedTownIds([])}
                        disabled={includedTownIds.length === 0}
                        className="px-2 py-1 rounded text-[11px] font-medium text-outline hover:bg-surface-container-low disabled:opacity-40 disabled:hover:bg-transparent transition-colors cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>

                {/* Grid of Interactive Town Tiles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
                  {towns
                    .filter((t) => t.id !== townId)
                    .map((t) => {
                      const isSelected = includedTownIds.includes(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setIncludedTownIds((prev) =>
                              isSelected
                                ? prev.filter((id) => id !== t.id)
                                : [...prev, t.id],
                            );
                          }}
                          className={`relative group rounded-md p-3 text-left transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 border ${
                            isSelected
                              ? 'bg-white border-primary-container shadow-xs ring-2 ring-primary-container/15'
                              : 'bg-white/90 border-[#e8dfd8] hover:border-primary-container/40 hover:bg-white hover:shadow-2xs'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-all duration-150 ${
                                isSelected
                                  ? 'bg-primary-container border-primary-container text-white shadow-2xs'
                                  : 'border-border-strong bg-white group-hover:border-primary-container/60'
                              }`}
                            >
                              {isSelected && <Check size={11} weight="bold" />}
                            </span>
                            <div className="flex flex-col min-w-0">
                              <span
                                className={`text-xs font-bold truncate leading-tight transition-colors ${
                                  isSelected
                                    ? 'text-on-surface'
                                    : 'text-[#3d322e]'
                                }`}
                              >
                                {t.name}
                              </span>
                              <span className="text-[10px] text-outline font-mono mt-0.5">
                                HUB · {t.code}
                              </span>
                            </div>
                          </div>

                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 border transition-colors ${
                              isSelected
                                ? 'bg-[#fff0eb] border-peach-container text-primary-container'
                                : 'bg-surface-container-low border-surface-container-highest text-outline'
                            }`}
                          >
                            {t.code}
                          </span>
                        </button>
                      );
                    })}

                  {towns.filter((t) => t.id !== townId).length === 0 && (
                    <div className="col-span-full py-4 text-center text-xs text-outline italic bg-white/60 rounded-md border border-dashed border-[#e8dfd8]">
                      No additional towns available to include.
                    </div>
                  )}
                </div>

                {/* Multi-Town Scope Notice Banner */}
                {includedTownIds.length > 0 && (
                  <div className="mt-1 p-3 rounded-md bg-white border border-secondary-container flex items-start gap-2.5 shadow-2xs animate-in fade-in slide-in-from-top-1 duration-150">
                    <CheckCircle
                      size={18}
                      weight="fill"
                      className="text-brand-secondary shrink-0 mt-0.5"
                    />
                    <div className="flex flex-col text-xs text-success-text leading-relaxed">
                      <span className="font-bold">
                        Inter-Town Visibility Activated
                      </span>
                      <span className="text-brand-secondary text-[11px]">
                        Members in{' '}
                        <strong>
                          {towns
                            .filter((t) => includedTownIds.includes(t.id))
                            .map((t) => t.name)
                            .join(', ')}
                        </strong>{' '}
                        will see this event directly within their local town
                        calendar. Their Contact Persons (PC) will receive
                        inter-town reminders.
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* SECTION: Schedule & Timing */}
          <div className="flex flex-col gap-3 pt-3 border-t border-surface-container">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary-container" />
              <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
                Schedule & Timing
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
                  <span>Start Date & Time</span>
                  <span className="text-primary-container">*</span>
                </label>
                <DateTimePicker
                  id="activity-start-date"
                  value={startDate}
                  onChange={setStartDate}
                  placeholder="Select start date & time"
                  minDate={minAllowedScheduleDate}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="activity-end-date"
                  className="font-bold text-on-surface flex items-center gap-1.5 text-xs"
                >
                  <Clock size={14} weight="bold" className="text-outline" />
                  <span>End Date & Time</span>
                  <span className="text-outline font-normal">(Optional)</span>
                </label>
                <DateTimePicker
                  id="activity-end-date"
                  value={endDate}
                  onChange={setEndDate}
                  placeholder="Select end date & time"
                  minDate={
                    startDate ? startDate.split('T')[0] : minAllowedScheduleDate
                  }
                />
              </div>
            </div>

            {/* Auto-Determined Status Badge */}
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-md bg-surface-container-low border border-surface-container-highest text-xs">
              <div className="flex items-center gap-2">
                <Clock
                  size={16}
                  weight="bold"
                  className="text-primary-container"
                />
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

          {/* SECTION: Audit & Revision Reason (Required if Editing) */}
          {isEditing && (
            <div className="flex flex-col gap-2 p-4 bg-surface-container-low rounded-md border border-surface-container-highest">
              <label
                htmlFor="activity-change-reason-input"
                className="flex items-center gap-1.5 text-xs font-bold text-primary-container"
              >
                <Info size={16} weight="bold" />
                <span>Documented Change Reason (Audit Log) *</span>
              </label>
              <p className="text-[11px] text-outline">
                Required by Inter-Hub audit standards. State why the dates,
                status, or scope were altered.
              </p>
              <input
                id="activity-change-reason-input"
                type="text"
                value={changeReason}
                onChange={(e) => setChangeReason(e.target.value)}
                placeholder="e.g. Rescheduled due to diocesan retreat."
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
      </div>
    </div>
  );
};
