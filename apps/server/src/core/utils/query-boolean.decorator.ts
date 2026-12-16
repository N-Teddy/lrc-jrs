import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

const VALUES: Record<string, boolean> = {
  true: true,
  '1': true,
  false: false,
  '0': false,
};

/**
 * An optional yes/no filter in a query string. Anything else is ignored.
 * It reads the raw text, because the automatic conversion already turned
 * every non-empty text, even 'false', into `true`.
 */
export const QueryBoolean = () =>
  applyDecorators(
    IsOptional(),
    Transform(
      ({ obj, key }: { obj: Record<string, unknown>; key: string }) =>
        VALUES[String(obj[key])],
    ),
    IsBoolean(),
  );
