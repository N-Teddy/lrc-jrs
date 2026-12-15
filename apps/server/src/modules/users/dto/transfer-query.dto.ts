import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../../shared/dto/pagination-query.dto';

export class TransferQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  townId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  activeTownId?: string;

  @ApiPropertyOptional({ enum: ['ALL', 'INBOUND', 'OUTBOUND'] })
  @IsOptional()
  @IsIn(['ALL', 'INBOUND', 'OUTBOUND'])
  direction?: string;
}
