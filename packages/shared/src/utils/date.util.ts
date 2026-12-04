export type DateInput = Date | string | number;

const MILLISECONDS = {
  minute: 60 * 1000,
  hour: 60 * 60 * 1000,
  day: 24 * 60 * 60 * 1000,
} as const;

export class DateUtil {
  static now(): Date {
    return new Date();
  }

  static parse(value: DateInput): Date {
    const date =
      value instanceof Date ? new Date(value.getTime()) : new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new RangeError(`Invalid date value: ${String(value)}`);
    }
    return date;
  }

  static toIso(value: DateInput): string {
    return this.parse(value).toISOString();
  }

  static addMinutes(value: DateInput, minutes: number): Date {
    return new Date(
      this.parse(value).getTime() + minutes * MILLISECONDS.minute,
    );
  }

  static addHours(value: DateInput, hours: number): Date {
    return new Date(this.parse(value).getTime() + hours * MILLISECONDS.hour);
  }

  static addDays(value: DateInput, days: number): Date {
    return new Date(this.parse(value).getTime() + days * MILLISECONDS.day);
  }

  static subtractDays(value: DateInput, days: number): Date {
    return this.addDays(value, -days);
  }

  static isExpired(
    value: DateInput,
    reference: DateInput = this.now(),
  ): boolean {
    return this.parse(value).getTime() < this.parse(reference).getTime();
  }

  static utcMonthRange(
    year: number,
    month: number,
  ): { start: Date; end: Date } {
    return {
      start: new Date(Date.UTC(year, month - 1, 1)),
      end: new Date(Date.UTC(year, month, 1)),
    };
  }

  static utcYearRange(year: number): { start: Date; end: Date } {
    return {
      start: new Date(Date.UTC(year, 0, 1)),
      end: new Date(Date.UTC(year + 1, 0, 1)),
    };
  }
}
