import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsMongoId, IsOptional, IsString, MaxLength } from 'class-validator';

export class ReserveDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  fullName?: string;
}

/**
 * A reservation made from the desktop app. Unlike the public link, it may name
 * a member, who then counts as that member and not as a guest.
 */
export class StaffReserveDto extends ReserveDto {
  /** The town whose reservation link is used. */
  @ApiProperty()
  @IsString()
  townId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  memberId?: string;
}
