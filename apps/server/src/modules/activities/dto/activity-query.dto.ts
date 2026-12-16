import { ActivityStatus, ActivityType } from '@jrs/shared';
import { ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { IsStringEnum } from '../../../core/utils/is-string-enum.util';
import { PaginationQueryDto } from '../../../shared/dto/pagination-query.dto';
import { TownFilterDto } from '../../../shared/dto/town-filter.dto';

export class ActivityQueryDto extends IntersectionType(
  PaginationQueryDto,
  TownFilterDto,
) {
  @ApiPropertyOptional({
    description: 'Filter by host town ID organizing the activity',
  })
  @IsOptional()
  @IsString()
  hostTownId?: string;

  @ApiPropertyOptional({
    description: 'Filter by scheduled year',
    minimum: 2000,
    example: 2026,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  year?: number;

  @ApiPropertyOptional({
    description: 'Filter by month of year (1-12)',
    minimum: 1,
    maximum: 12,
    example: 3,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;

  @ApiPropertyOptional({
    enum: ActivityType,
    description: 'Filter by canonical activity type',
  })
  @IsOptional()
  @IsStringEnum(ActivityType)
  activityType?: ActivityType;

  @ApiPropertyOptional({
    enum: ActivityStatus,
    description: 'Filter by activity status',
  })
  @IsOptional()
  @IsStringEnum(ActivityStatus)
  status?: ActivityStatus;
}
