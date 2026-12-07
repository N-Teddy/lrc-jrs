import { daysInMonth, firstWeekdayIndex, toDateKey } from '../../shared/dates';
import type { SelectOption } from '../CustomSelect';

export const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MONTH_NAMES_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

export const MONTH_NAMES_SHORT_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const MONTH_NAMES_SHORT_FR = [
  'Janv.',
  'Févr.',
  'Mars',
  'Avr.',
  'Mai',
  'Juin',
  'Juil.',
  'Août',
  'Sept.',
  'Oct.',
  'Nov.',
  'Déc.',
];

export const DAY_NAMES_SHORT_EN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
export const DAY_NAMES_SHORT_FR = ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'];

export function getMonthNames(isFrench: boolean) {
  return isFrench ? MONTH_NAMES_FR : MONTH_NAMES_EN;
}

export function getMonthNamesShort(isFrench: boolean) {
  return isFrench ? MONTH_NAMES_SHORT_FR : MONTH_NAMES_SHORT_EN;
}

export function getDayNamesShort(isFrench: boolean) {
  return isFrench ? DAY_NAMES_SHORT_FR : DAY_NAMES_SHORT_EN;
}

export function padZero(n: number): string {
  return n.toString().padStart(2, '0');
}

export const HOUR_OPTIONS: SelectOption<string>[] = Array.from({
  length: 24,
}).map((_, i) => {
  const h = padZero(i);
  return { value: h, label: `${h} h` };
});

export const MINUTE_OPTIONS: SelectOption<string>[] = [
  '00',
  '05',
  '10',
  '15',
  '20',
  '25',
  '30',
  '35',
  '40',
  '45',
  '50',
  '55',
].map((m) => ({ value: m, label: `${m} min` }));

export function formatDateString(
  year: number,
  monthIndex: number,
  day: number,
): string {
  return toDateKey(new Date(year, monthIndex, day)) ?? '';
}

export function formatDisplayDate(
  isoDateStr?: string,
  isFrench = false,
): string {
  if (!isoDateStr) return '';
  const parts = isoDateStr.split('-');
  if (parts.length < 3) return isoDateStr;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day))
    return isoDateStr;
  const monthNamesShort = getMonthNamesShort(isFrench);
  return `${day} ${monthNamesShort[month]} ${year}`;
}

export function formatDisplayMonthYear(val?: string, isFrench = false): string {
  if (!val) return '';
  const parts = val.split('-');
  if (parts.length < 2) return val;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  if (Number.isNaN(year) || Number.isNaN(month)) return val;
  const monthNames = getMonthNames(isFrench);
  return `${monthNames[month]} ${year}`;
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return daysInMonth(year, monthIndex);
}

export function getFirstDayOfWeek(year: number, monthIndex: number): number {
  // Monday = 0, Sunday = 6
  return firstWeekdayIndex(year, monthIndex, 1);
}
