import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsMongoId,
  IsOptional,
} from 'class-validator';

export class UpdateAccessDto {
  @ApiPropertyOptional({
    description: 'Enable or disable platform login access',
  })
  @IsOptional()
  @IsBoolean()
  hasAppAccess?: boolean;

  @ApiPropertyOptional({
    description: 'Revoke access (triggers security 403 suspension)',
  })
  @IsOptional()
  @IsBoolean()
  isAccessRevoked?: boolean;

  @ApiPropertyOptional({
    description:
      'Generate fresh temporary credentials and dispatch invite via WhatsApp/Email',
  })
  @IsOptional()
  @IsBoolean()
  resendInvite?: boolean;

  @ApiPropertyOptional({
    description: 'Preferred channel for sending temporary credentials',
    enum: ['email', 'whatsapp'],
  })
  @IsOptional()
  channel?: 'email' | 'whatsapp';

  @ApiPropertyOptional({
    description: 'Permitted external town IDs for cross-hub read access',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsMongoId({ each: true })
  allowedReadTownIds?: string[];

  @ApiPropertyOptional({
    description: 'Preferred language for communication and credentials',
    enum: ['fr', 'en'],
  })
  @IsOptional()
  @IsIn(['fr', 'en'])
  preferredLanguage?: 'fr' | 'en';
}
