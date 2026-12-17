import {
  ACTIVITY_RULES,
  ActivityStatus,
  ActivityType,
  DateUtil,
  earliestActivityStart,
  type IActivity,
  type ICreateActivityDto,
  type IUpdateActivityDto,
} from '@jrs/shared';

/** Dates are local `YYYY-MM-DDTHH:mm`, as the date picker reads and writes them. */
export interface ActivityFormValues {
  title: string;
  activityType: ActivityType;
  townId: string;
  includedTownIds: string[];
  startDate: string;
  endDate: string;
}

const pad = (value: number) => String(value).padStart(2, '0');

function toPickerValue(value: Date): string {
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
}

const DEFAULT_SLOT_HOURS = 3;

/**
 * A new activity starts at the next full hour and lasts three hours. When that
 * would run past midnight, it is tomorrow from 9:00 to 12:00 instead.
 */
export function defaultSlot(now = new Date()): { start: Date; end: Date } {
  const start = new Date(now);
  start.setHours(start.getHours() + 1, 0, 0, 0);
  const end = new Date(start);
  end.setHours(end.getHours() + DEFAULT_SLOT_HOURS);
  if (end.getDate() === start.getDate() && start.getDate() === now.getDate()) {
    return { start, end };
  }
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(9, 0, 0, 0);
  const tomorrowEnd = new Date(tomorrow);
  tomorrowEnd.setHours(9 + DEFAULT_SLOT_HOURS);
  return { start: tomorrow, end: tomorrowEnd };
}

export function toActivityFormValues(
  activity: IActivity | undefined,
  defaultTownId: string,
): ActivityFormValues {
  if (!activity) {
    const { start, end } = defaultSlot();
    return {
      title: '',
      activityType: ActivityType.MONTHLY_MEETING,
      townId: defaultTownId,
      includedTownIds: [],
      startDate: toPickerValue(start),
      endDate: toPickerValue(end),
    };
  }
  return {
    title: activity.title,
    activityType: activity.activityType,
    townId: activity.townId,
    includedTownIds: activity.includedTownIds ?? [],
    startDate: toPickerValue(new Date(activity.startDate)),
    endDate: toPickerValue(new Date(activity.endDate)),
  };
}

/** Without an end, an activity lasts the default time, as on the server. */
function getEnd({ startDate, endDate }: ActivityFormValues): Date {
  return endDate
    ? new Date(endDate)
    : DateUtil.addHours(startDate, ACTIVITY_RULES.DEFAULT_DURATION_HOURS);
}

export function toCreateActivityDto(
  values: ActivityFormValues,
): ICreateActivityDto {
  return {
    title: values.title.trim(),
    activityType: values.activityType,
    townId: values.townId,
    hostTownId: values.townId,
    includedTownIds: values.includedTownIds,
    startDate: new Date(values.startDate).toISOString(),
    endDate: getEnd(values).toISOString(),
  };
}

/** The fields that differ from `initial`, ready to send. */
export function getActivityChanges(
  initial: ActivityFormValues,
  values: ActivityFormValues,
): IUpdateActivityDto {
  const changes: IUpdateActivityDto = {};
  const title = values.title.trim();

  if (title !== initial.title) changes.title = title;
  if (values.activityType !== initial.activityType) {
    changes.activityType = values.activityType;
  }
  if (values.townId !== initial.townId) changes.townId = values.townId;
  if (
    [...values.includedTownIds].sort().join() !==
    [...initial.includedTownIds].sort().join()
  ) {
    changes.includedTownIds = values.includedTownIds;
  }
  if (values.startDate && values.startDate !== initial.startDate) {
    changes.startDate = new Date(values.startDate).toISOString();
  }
  if (values.endDate !== initial.endDate && values.startDate) {
    changes.endDate = getEnd(values).toISOString();
  }
  return changes;
}

/** The text key of the first problem, or `null` when the form can be sent. */
export function getActivityFormError(
  values: ActivityFormValues,
  isStartChanged: boolean,
): string | null {
  if (!values.title.trim()) return 'activities:form.errorTitleRequired';
  if (!values.townId) return 'activities:form.errorTownRequired';
  if (!values.startDate) return 'activities:form.errorStartRequired';

  const start = new Date(values.startDate);
  if (isStartChanged && start < earliestActivityStart()) {
    return 'activities:form.errorStartTooOld';
  }
  // An activity must end after it starts, not at the same moment.
  if (getEnd(values) <= start) {
    return 'errors:ERR_ACTIVITY_END_DATE_BEFORE_START';
  }
  return null;
}

/** The first day the date picker offers. */
export function getEarliestStartDay(): string {
  return toPickerValue(earliestActivityStart()).slice(0, 10);
}

/** The status the schedule gives an activity that is not cancelled. */
export function getScheduledStatus(values: ActivityFormValues): ActivityStatus {
  const now = new Date();
  if (!values.startDate || now < new Date(values.startDate)) {
    return ActivityStatus.SCHEDULED;
  }
  return now <= getEnd(values)
    ? ActivityStatus.IN_PROGRESS
    : ActivityStatus.COMPLETED;
}
