import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';
import { IsIntegrationDate } from '../../../core/utils/integration-date.util';
import { IsEmailOrEmpty } from '../../../core/utils/is-email-or-empty.util';

export class CreateMemberDto {
  @ApiProperty({
    example: 'Samuel Eto',
    description: 'Full name of the member',
  })
  @IsNotEmpty()
  @IsString()
  fullName: string;

  @ApiProperty({
    example: '+237674440001',
    description: 'Phone number of the member',
  })
  @IsNotEmpty()
  @IsString()
  phoneNumber: string;

  @ApiPropertyOptional({
    example: 'samuel.eto@lrcjrs.org',
    description: 'Email address of the member',
  })
  @IsEmailOrEmpty()
  email?: string;

  @ApiProperty({
    example: '2002-04-15',
    description: 'Date of birth in YYYY-MM-DD format',
  })
  @IsNotEmpty()
  @IsDateString()
  dateOfBirth: string;

  @ApiPropertyOptional({
    example: 'dla',
    description: 'Target home town ID or code',
  })
  @IsOptional()
  @IsString()
  homeTownId?: string;

  @ApiPropertyOptional({
    example: 'https://example.com/avatar.svg',
    description: 'Direct avatar image URL if already uploaded',
  })
  @IsOptional()
  @IsString()
  avatarUrl?: string;

  @ApiPropertyOptional({
    example: 'MALE',
    enum: ['MALE', 'FEMALE'],
    description: 'Gender of the member',
  })
  @IsOptional()
  @IsEnum(['MALE', 'FEMALE'])
  gender?: 'MALE' | 'FEMALE';

  @ApiPropertyOptional({
    example: '2026-09-01',
    description:
      'Integration date, MM-YYYY or YYYY-MM-DD; stored as YYYY-MM-DD',
  })
  @IsOptional()
  @IsIntegrationDate()
  integrationDate?: string;

  @ApiPropertyOptional({
    example: 'fr',
    enum: ['fr', 'en'],
    description: 'Preferred language of the member',
  })
  @IsOptional()
  @IsEnum(['fr', 'en'])
  preferredLanguage?: 'fr' | 'en';
}
