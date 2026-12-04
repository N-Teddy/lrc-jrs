import type { IAuthUser } from '@jrs/shared';
import { Controller, Get, Headers, Param, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Authorize } from '../../../core/decorators/authorize.decorator';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { MemberQueryDto } from '../dto';
import { MemberQueryService } from '../services/member-query.service';

@ApiTags('Members & Users')
@ApiBearerAuth()
@Controller('users')
export class MemberQueryController {
  constructor(private readonly queries: MemberQueryService) {}

  @Get()
  @Authorize({ action: 'read', town: { source: 'query', key: 'townId' } })
  @ApiOperation({ summary: 'List community members with pagination & search' })
  @ApiResponse({ status: 200, description: 'Paginated list of members' })
  async findAll(
    @Query() query: MemberQueryDto,
    @Headers('x-town-id') xTownId?: string,
    @CurrentUser() currentUser?: IAuthUser,
  ) {
    return this.queries.findAll(query, xTownId, currentUser);
  }

  @Get('stats')
  @Authorize({ action: 'read', town: { source: 'query', key: 'townId' } })
  @ApiOperation({ summary: 'Get aggregate community metrics for town hub' })
  @ApiResponse({ status: 200, description: 'Member statistics for the hub' })
  async getStats(
    @Query('townId') townId?: string,
    @Headers('x-town-id') xTownId?: string,
    @CurrentUser() currentUser?: IAuthUser,
  ) {
    return this.queries.getStats(townId || xTownId, currentUser);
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
