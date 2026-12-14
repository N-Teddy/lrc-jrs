import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { IsStrongPassword } from '../../../core/utils/password-policy.util';

export class ChangePasswordDto {
  @ApiProperty({
    example: 'OldPassword123!',
    description: 'Current password',
  })
  @IsNotEmpty()
  @IsString()
  currentPassword: string;

  @ApiProperty({
    example: 'Cobalt#7',
    description: 'New password',
  })
  @IsNotEmpty()
  @IsString()
  @IsStrongPassword()
  newPassword: string;
}
