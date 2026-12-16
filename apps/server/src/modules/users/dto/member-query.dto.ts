import { UserRole } from '@jrs/shared';
import { ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { IsStringEnum } from '../../../core/utils/is-string-enum.util';
import { PaginationQueryDto } from '../../../shared/dto/pagination-query.dto';
import { TownFilterDto } from '../../../shared/dto/town-filter.dto';

export class MemberQueryDto extends IntersectionType(
  PaginationQueryDto,
  TownFilterDto,
) {
  @ApiPropertyOptional({
    enum: UserRole,
    description: 'Filter by community role',
  })
  @IsOptional()
  @IsStringEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({
    description:
      'Filter by account status (e.g. ACTIVE, PENDING_ACTIVATION, MUST_CHANGE_PASSWORD, REVOKED)',
  })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({
    description: 'Filter only JR age-eligible youth (18-30)',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === 'true' || value === true || value === 1 || value === '1') {
      return true;
    }
    if (value === 'false' || value === false || value === 0 || value === '0') {
      return false;
    }
    return undefined;
  })
  @IsBoolean()
  isJr?: boolean | string;

  @ApiPropertyOptional({
    description: 'Filter only members with or without platform app access',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === 'true' || value === true || value === 1 || value === '1') {
      return true;
    }
    if (value === 'false' || value === false || value === 0 || value === '0') {
      return false;
    }
    return undefined;
  })
  @IsBoolean()
  hasAppAccess?: boolean | string;

  @ApiPropertyOptional({
    description: 'Filter by whether app access has been revoked',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === 'true' || value === true || value === 1 || value === '1') {
      return true;
    }
    if (value === 'false' || value === false || value === 0 || value === '0') {
      return false;
    }
    return undefined;
  })
  @IsBoolean()
  isAccessRevoked?: boolean | string;

  @ApiPropertyOptional({
    description: 'Filter by whether the account still has a temporary password',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === 'true' || value === true || value === 1 || value === '1') {
      return true;
    }
    if (value === 'false' || value === false || value === 0 || value === '0') {
      return false;
    }
    return undefined;
  })
  @IsBoolean()
  isTemporaryPassword?: boolean | string;
}
