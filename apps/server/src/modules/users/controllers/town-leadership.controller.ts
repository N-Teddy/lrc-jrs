import { type IAuthUser, UserRole } from '@jrs/shared';
import { Body, Controller, Ip, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Authorize } from '../../../core/decorators/authorize.decorator';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { ChangeTownPcDto } from '../dto';
import { TownLeadershipService } from '../services/town-leadership.service';

@ApiTags('Members & Users Leadership')
@ApiBearerAuth()
@Controller('users')
export class TownLeadershipController {
  constructor(private readonly leadership: TownLeadershipService) {}

  @Post('change-pc')
  @Authorize({ roles: [UserRole.AP], action: 'write' })
  @ApiOperation({
    summary:
      'Transition PC leadership in a town, optionally demoting or revoking outgoing PC access',
  })
  @ApiResponse({ status: 200, description: 'PC leadership transitioned' })
  @ApiResponse({ status: 400, description: 'Validation or quota error' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden (requires AP or Town PC)',
  })
  @ApiResponse({ status: 404, description: 'Member not found' })
  async changeTownPc(
    @Body() dto: ChangeTownPcDto,
    @CurrentUser() currentUser: IAuthUser,
    @Ip() ipAddress: string,
  ) {
    return this.leadership.changeTownPc(dto, currentUser, ipAddress);
  }
}
