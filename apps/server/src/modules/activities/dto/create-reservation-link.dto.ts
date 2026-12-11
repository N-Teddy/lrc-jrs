import { ApiProperty } from '@nestjs/swagger';
import { IsMongoId } from 'class-validator';

export class CreateReservationLinkDto {
  @ApiProperty()
  @IsMongoId()
  activityId: string;

  @ApiProperty()
  @IsMongoId()
  townId: string;
}
