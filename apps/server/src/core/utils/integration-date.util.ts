import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { Matches, ValidateIf } from 'class-validator';

const MONTH_YEAR = /^(0[1-9]|1[0-2])-(\d{4})$/;
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/**
 * The one stored form of an integration date, YYYY-MM-DD as the desktop date
 * picker writes it. A month (MM-YYYY, from the registration page) becomes its
 * first day.
 */
export function toIntegrationDate(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  const month = MONTH_YEAR.exec(text);
  return month ? `${month[2]}-${month[1]}-01` : text;
}

/** An optional integration date: MM-YYYY or YYYY-MM-DD. Empty removes it. */
export const IsIntegrationDate = () =>
  applyDecorators(
    Transform(({ value }) => toIntegrationDate(value)),
    ValidateIf((_, value) => value !== undefined && value !== ''),
    Matches(DAY, { message: 'integrationDate must be MM-YYYY or YYYY-MM-DD' }),
  );
