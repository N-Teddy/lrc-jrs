import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthorizedTownScope } from '../../../core/access/access-policy.types';
import { Authorize } from '../../../core/decorators/authorize.decorator';
import { AuthorizedScope } from '../../../core/decorators/authorized-scope.decorator';
import { MemberQueryDto } from '../dto';
import { MemberQueryService } from '../services/member-query.service';

@ApiTags('Members & Users')
@ApiBearerAuth()
@Controller('users')
export class MemberQueryController {
  constructor(private readonly queries: MemberQueryService) {}

  @Get()
  @Authorize({
    action: 'read',
    town: { source: 'query', key: 'townId', allowMultiple: true },
  })
  @ApiOperation({ summary: 'List community members with pagination & search' })
  @ApiResponse({ status: 200, description: 'Paginated list of members' })
  async findAll(
    @Query() query: MemberQueryDto,
    @AuthorizedScope() scope: AuthorizedTownScope,
  ) {
    return this.queries.findAll(query, scope);
  }

  @Get('stats')
  @Authorize({ action: 'read', town: { source: 'query', key: 'townId' } })
  @ApiOperation({ summary: 'Get aggregate community metrics for town hub' })
  @ApiResponse({ status: 200, description: 'Member statistics for the hub' })
  async getStats(@AuthorizedScope() scope: AuthorizedTownScope) {
    return this.queries.getStats(scope);
  }

  @Get(':id')
  @Authorize({ action: 'read', resource: { type: 'member', param: 'id' } })
  @ApiOperation({ summary: 'Get full member profile details' })
  @ApiResponse({ status: 200, description: 'Member profile' })
  @ApiResponse({ status: 404, description: 'Member not found' })
  async findOne(@Param('id') id: string) {
    return this.queries.findMemberDetail(id);
  }
}
