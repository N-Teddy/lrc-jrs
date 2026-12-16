import { UserRole } from '@jrs/shared';
import { ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { IsStringEnum } from '../../../core/utils/is-string-enum.util';
import { QueryBoolean } from '../../../core/utils/query-boolean.decorator';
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
  @QueryBoolean()
  isJr?: boolean;

  @ApiPropertyOptional({
    description: 'Filter only members with or without platform app access',
  })
  @QueryBoolean()
  hasAppAccess?: boolean;

  @ApiPropertyOptional({
    description: 'Filter by whether app access has been revoked',
  })
  @QueryBoolean()
  isAccessRevoked?: boolean;

  @ApiPropertyOptional({
    description: 'Filter by whether the account still has a temporary password',
  })
  @QueryBoolean()
  isTemporaryPassword?: boolean;
}
