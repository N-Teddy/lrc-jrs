import type { IAuthUser } from '@jrs/shared';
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
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { MemberQueryDto, TransferQueryDto } from '../dto';
import { MemberQueryService } from '../services/member-query.service';
import { TransferLedgerService } from '../services/transfer-ledger.service';

@ApiTags('Members & Users')
@ApiBearerAuth()
@Controller('users')
export class MemberQueryController {
  constructor(
    private readonly queries: MemberQueryService,
    private readonly ledger: TransferLedgerService,
  ) {}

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

  @Get('transfers')
  @Authorize({
    action: 'read',
    town: { source: 'query', key: 'townId' },
  })
  @ApiOperation({ summary: 'Get the paginated town transfer ledger' })
  async getTransferLedger(
    @Query() query: TransferQueryDto,
    @AuthorizedScope() scope: AuthorizedTownScope,
    @CurrentUser() currentUser: IAuthUser,
  ) {
    return this.ledger.page(query, scope, currentUser);
  }

  @Get(':id')
  @Authorize({ action: 'read', resource: { type: 'member', param: 'id' } })
  @ApiOperation({ summary: 'Get full member profile details' })
  @ApiResponse({ status: 200, description: 'Member profile' })
  @ApiResponse({ status: 404, description: 'Member not found' })
  async findOne(
    @Param('id') id: string,
    @CurrentUser() currentUser: IAuthUser,
  ) {
    return this.queries.findMemberDetail(id, currentUser);
  }
}
