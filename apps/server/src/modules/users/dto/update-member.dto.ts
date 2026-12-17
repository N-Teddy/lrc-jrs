import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { CreateMemberDto } from './create-member.dto';

export class UpdateMemberDto extends PartialType(CreateMemberDto) {
  @ApiPropertyOptional({
    description:
      "The actor's own password. Required when a PC changes the phone or email of another PC.",
  })
  @IsOptional()
  @IsString()
  currentPassword?: string;
}
