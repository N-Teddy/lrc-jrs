import {
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
  type NotificationQueryDto,
} from '@jrs/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsMongoId, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../shared/dto/pagination-query.dto';

const CATEGORIES = Object.keys(NOTIFICATION_CATEGORIES);

export class NotificationListQueryDto
  extends PaginationQueryDto
  implements NotificationQueryDto
{
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(
    ({ value }: { value: unknown }) => value === 'true' || value === '1',
  )
  @IsBoolean()
  unreadOnly?: boolean;

  @ApiPropertyOptional({ enum: CATEGORIES })
  @IsOptional()
  @IsIn(CATEGORIES)
  category?: NotificationCategory;

  @ApiPropertyOptional({ description: 'Only notifications about this town' })
  @IsOptional()
  @IsMongoId()
  townId?: string;
}
