import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    example: '237693087159',
    description: 'Email or WhatsApp phone number',
  })
  @IsNotEmpty()
  @IsString()
  identifier: string;

  // No length rule: a short wrong password is simply wrong credentials.
  @ApiProperty({
    example: 'SecurePassword123!',
    description: 'Permanent or temporary password',
  })
  @IsNotEmpty()
  @IsString()
  password: string;
}
