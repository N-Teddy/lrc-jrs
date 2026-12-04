import type { IAuthUser } from '@jrs/shared';
import { Controller, Get, Headers, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Authorize } from '../../../core/decorators/authorize.decorator';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { ActivityQueryDto } from '../dto';
import { ActivityQueryService } from '../services/activity-query.service';

@ApiTags('Activities')
@ApiBearerAuth()
@Controller('activities')
export class ActivityQueryController {
  constructor(private readonly queries: ActivityQueryService) {}

  @Get()
  @Authorize({ action: 'read', town: { source: 'query', key: 'townId' } })
  @ApiOperation({
    summary: 'List community activities with filters, year/month & pagination',
  })
  findAll(
    @Query() query: ActivityQueryDto,
    @Headers('x-town-id') townId?: string,
    @CurrentUser() user?: IAuthUser,
  ) {
    return this.queries.findAll(query, townId, user);
  }

  @Get('stats')
  @Authorize({ action: 'read', town: { source: 'query', key: 'townId' } })
  @ApiOperation({ summary: 'Get aggregate activity and attendance metrics' })
  getStats(
    @Query('townId') townId?: string,
    @Query('year') year?: number,
    @Query('month') month?: number,
    @Headers('x-town-id') headerTownId?: string,
    @CurrentUser() user?: IAuthUser,
  ) {
    return this.queries.findStats(
      townId,
      year ? Number(year) : undefined,
      month ? Number(month) : undefined,
      headerTownId,
      user,
    );
  }

  @Get('member/:memberId/history')
  @Authorize({
    action: 'read',
    resource: { type: 'member', param: 'memberId' },
  })
  @ApiOperation({
    summary: 'Get attendance history and engagement summary for a member',
  })
  getMemberHistory(@Param('memberId') memberId: string) {
    return this.queries.getMemberAttendanceHistory(memberId);
  }

  @Get(':id')
  @Authorize({ action: 'read', resource: { type: 'activity', param: 'id' } })
  @ApiOperation({ summary: 'Get single activity details' })
  findById(@Param('id') id: string) {
    return this.queries.findById(id);
  }
}
