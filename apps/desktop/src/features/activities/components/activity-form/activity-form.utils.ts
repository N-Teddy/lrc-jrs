import { ActivityStatus } from '@jrs/shared';

// Convert ISO string to format suitable for DateTimePicker: YYYY-MM-DDTHH:mm
export function toDateTimeLocalString(isoString?: string): string {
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

// Auto-determine activity status based on date/time schedule
export function computeActivityStatus(
  startDate: string,
  endDate: string,
): ActivityStatus {
  if (!startDate) return ActivityStatus.SCHEDULED;
  const now = new Date();
  const s = new Date(startDate);
  const e = endDate ? new Date(endDate) : s;
  if (now < s) return ActivityStatus.SCHEDULED;
  if (now >= s && now <= e) return ActivityStatus.IN_PROGRESS;
  return ActivityStatus.COMPLETED;
}

// Backlog rule: Grace window for scheduling activities in past months
// Day 1-14: allow from 1st of previous month; Day > 14: allow only from 1st of current month
export function getMinAllowedScheduleDate(): string {
  const now = new Date();
  const currentDay = now.getDate();
  const minDateObj =
    currentDay <= 14
      ? new Date(now.getFullYear(), now.getMonth() - 1, 1)
      : new Date(now.getFullYear(), now.getMonth(), 1);

  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${minDateObj.getFullYear()}-${pad(minDateObj.getMonth() + 1)}-${pad(minDateObj.getDate())}`;
}

export interface ActivityFormValues {
  title: string;
  townId: string;
  startDate: string;
  endDate: string;
  isEditing: boolean;
  isCompleted: boolean;
  changeReason: string;
}

export function validateActivityForm(
  values: ActivityFormValues,
): string | null {
  const {
    title,
    townId,
    startDate,
    endDate,
    isEditing,
    isCompleted,
    changeReason,
  } = values;

  if (isCompleted) {
    return 'Completed activities cannot be modified.';
  }

  if (!title.trim()) {
    return 'Activity title is required.';
  }

  if (!townId) {
    return 'Please select a host town.';
  }

  if (!startDate) {
    return 'Start date and time are required.';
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
      return 'Activities cannot be scheduled for past months, except within the 14-day grace window into the previous month.';
    }
  }

  const startIso = parsedStart.toISOString();
  const endIso = endDate ? new Date(endDate).toISOString() : undefined;

  if (endIso && new Date(endIso) < new Date(startIso)) {
    return 'End date/time cannot be before start date/time.';
  }

  if (isEditing && !changeReason.trim()) {
    return 'Please provide a documented reason for this update or reschedule.';
  }

  return null;
}
