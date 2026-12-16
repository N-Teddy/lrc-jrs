import { UserRole } from '@jrs/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsStringEnum } from '../../../core/utils/is-string-enum.util';

export class UpdateMemberRoleDto {
  @ApiProperty({ enum: UserRole })
  @IsStringEnum(UserRole)
  role: UserRole;
}
