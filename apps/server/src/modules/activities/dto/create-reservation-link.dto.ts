import { ApiProperty } from '@nestjs/swagger';
import { IsMongoId, IsString } from 'class-validator';

export class CreateReservationLinkDto {
  @ApiProperty()
  @IsMongoId()
  activityId: string;

  @ApiProperty()
  @IsString()
  townId: string;
}
