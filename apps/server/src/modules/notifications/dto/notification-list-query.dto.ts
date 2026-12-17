import {
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
  type NotificationQueryDto,
} from '@jrs/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { QueryBoolean } from '../../../core/utils/query-boolean.decorator';
import { PaginationQueryDto } from '../../../shared/dto/pagination-query.dto';

const CATEGORIES = Object.keys(NOTIFICATION_CATEGORIES);

export class NotificationListQueryDto
  extends PaginationQueryDto
  implements NotificationQueryDto
{
  @ApiPropertyOptional()
  @QueryBoolean()
  unreadOnly?: boolean;

  @ApiPropertyOptional({ enum: CATEGORIES })
  @IsOptional()
  @IsIn(CATEGORIES)
  category?: NotificationCategory;

  @ApiPropertyOptional({ description: 'Only notifications about this town' })
  @IsOptional()
  @IsMongoId()
  townId?: string;

  @ApiPropertyOptional({
    maxLength: 100,
    description: 'Words to find in the text, in French or English',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}
