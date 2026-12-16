import type { IAuthUser } from '@jrs/shared';
import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Authorize } from '../../core/decorators/authorize.decorator';
import { CurrentUser } from '../../core/decorators/current-user.decorator';
import { GlobalSearchQueryDto } from './dto/global-search-query.dto';
import { SearchService } from './search.service';

@ApiTags('Search')
@ApiBearerAuth()
@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  @Authorize({ action: 'read', town: { source: 'query', key: 'townId' } })
  @ApiOperation({ summary: 'Search records in the active town' })
  search(
    @Query() query: GlobalSearchQueryDto,
    @CurrentUser() currentUser: IAuthUser,
  ) {
    return this.searchService.search(query, currentUser);
  }
}
