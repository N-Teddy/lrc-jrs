import { type IAuthUser, UserRole } from '@jrs/shared';
import { Body, Controller, Ip, Param, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Authorize } from '../../../core/decorators/authorize.decorator';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { TransferTownDto } from '../dto';
import { MemberTransferService } from '../services/member-transfer.service';

@ApiTags('Members & Users Transfer')
@ApiBearerAuth()
@Controller('users')
export class MemberTransferController {
  constructor(private readonly transfers: MemberTransferService) {}

  @Post(':id/transfer')
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    resource: { type: 'member', param: 'id' },
  })
  @ApiOperation({ summary: 'Transfer a community member to another town hub' })
  @ApiResponse({ status: 200, description: 'Member transferred successfully' })
  @ApiResponse({ status: 400, description: 'Invalid transfer parameters' })
  @ApiResponse({ status: 403, description: 'Forbidden transfer' })
  @ApiResponse({ status: 404, description: 'Member or town not found' })
  async transfer(
    @Param('id') id: string,
    @Body() dto: TransferTownDto,
    @CurrentUser() currentUser: IAuthUser,
    @Ip() ipAddress: string,
  ) {
    return this.transfers.transferMember(id, dto, currentUser, ipAddress);
  }
}
