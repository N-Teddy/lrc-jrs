import { ACTIVITY_RULES } from '../constants/service.constant.js';
import { DateUtil } from './date.util.js';

/**
 * The earliest start an activity may be given: any time in the current month,
 * or up to two weeks back when that reaches into the previous month.
 */
export function earliestActivityStart(now: Date = new Date()): Date {
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const graceStart = DateUtil.subtractDays(
    now,
    ACTIVITY_RULES.ATTENDANCE_LOOKBACK_DAYS,
  );
  return graceStart < monthStart ? graceStart : monthStart;
}
