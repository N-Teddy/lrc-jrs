import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthorizedTownScope } from '../../../core/access/access-policy.types';
import { Authorize } from '../../../core/decorators/authorize.decorator';
import { AuthorizedScope } from '../../../core/decorators/authorized-scope.decorator';
import { ActivityQueryDto } from '../dto';
import { ActivityQueryService } from '../services/activity-query.service';

@ApiTags('Activities')
@ApiBearerAuth()
@Controller('activities')
export class ActivityQueryController {
  constructor(private readonly queries: ActivityQueryService) {}

  @Get()
  @Authorize({
    action: 'read',
    town: { source: 'query', key: 'townId', allowMultiple: true },
  })
  @ApiOperation({
    summary: 'List community activities with filters, year/month & pagination',
  })
  findAll(
    @Query() query: ActivityQueryDto,
    @AuthorizedScope() scope: AuthorizedTownScope,
  ) {
    return this.queries.findAll(query, scope);
  }

  @Get('stats')
  @Authorize({ action: 'read', town: { source: 'query', key: 'townId' } })
  @ApiOperation({ summary: 'Get aggregate activity and attendance metrics' })
  getStats(
    @AuthorizedScope() scope: AuthorizedTownScope,
    @Query('year') year?: number,
    @Query('month') month?: number,
  ) {
    return this.queries.findStats(
      scope,
      year ? Number(year) : undefined,
      month ? Number(month) : undefined,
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
