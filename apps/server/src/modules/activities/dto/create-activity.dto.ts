import { ActivityStatus, ActivityType } from '@jrs/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import { IsStringEnum } from '../../../core/utils/is-string-enum.util';

export class CreateActivityDto {
  @ApiProperty({
    example: 'Youth Monthly Gathering',
    description: 'Title of the activity',
  })
  @IsNotEmpty()
  @IsString()
  title: string;

  @ApiProperty({
    enum: ActivityType,
    example: ActivityType.MONTHLY_MEETING,
    description: 'Canonical activity type',
  })
  @IsNotEmpty()
  @IsStringEnum(ActivityType)
  activityType: ActivityType;

  @ApiProperty({
    example: '2026-03-15T15:00:00.000Z',
    description: 'Scheduled start date and time (ISO format, >= 2026)',
  })
  @IsNotEmpty()
  @IsDateString()
  startDate: string;

  @ApiPropertyOptional({
    example: '2026-03-15T18:00:00.000Z',
    description:
      'Scheduled end date and time (required for multi-day conferences)',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiProperty({
    example: '60c72b2f9b1d8b001f8e4a1a',
    description: 'Town ID where the activity takes place',
  })
  @IsNotEmpty()
  @IsString()
  townId: string;

  @ApiPropertyOptional({
    example: 'Monthly planning and review agenda.',
    description: 'Administrative notes, details, and agenda',
  })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({
    example: '60c72b2f9b1d8b001f8e4a1a',
    description: 'Host town organizing the activity',
  })
  @IsNotEmpty()
  @IsString()
  hostTownId: string;

  @ApiPropertyOptional({
    example: ['60c72b2f9b1d8b001f8e4a1b'],
    description: 'IDs of other participating towns included in this activity',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  includedTownIds?: string[];

  @ApiPropertyOptional({
    enum: ActivityStatus,
    description: 'Initial activity status (computed automatically if omitted)',
  })
  @IsOptional()
  @IsStringEnum(ActivityStatus)
  status?: ActivityStatus;
}
