import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { IsStrongPassword } from '../../../core/utils/password-policy.util';

export class CompleteSetupDto {
  @ApiProperty({
    example: 'Cobalt#7',
    description: 'Permanent password to replace temporary password',
  })
  @IsNotEmpty()
  @IsString()
  @IsStrongPassword()
  newPassword: string;
}
