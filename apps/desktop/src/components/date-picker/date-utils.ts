import type { SelectOption } from '../CustomSelect';

const twoDigits = (value: number) => String(value).padStart(2, '0');

export const HOUR_OPTIONS: SelectOption<string>[] = Array.from(
  { length: 24 },
  (_, hour) => ({ value: twoDigits(hour), label: `${twoDigits(hour)} h` }),
);

export const MINUTE_OPTIONS: SelectOption<string>[] = Array.from(
  { length: 12 },
  (_, step) => ({
    value: twoDigits(step * 5),
    label: `${twoDigits(step * 5)} min`,
  }),
);
