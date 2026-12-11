import { ActivityType } from '@jrs/shared';
import { ApiProperty } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsEnum } from 'class-validator';

export class UpdateReservationSettingsDto {
  @ApiProperty({ enum: ActivityType, isArray: true })
  @IsArray()
  @ArrayUnique()
  @IsEnum(ActivityType, { each: true })
  activityTypes: ActivityType[];
}
