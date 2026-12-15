import { type IAuthUser, UserRole } from '@jrs/shared';
import { Body, Controller, Ip, Param, Patch } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Authorize } from '../../../core/decorators/authorize.decorator';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { UpdateAccessDto } from '../dto';
import { MemberAccessService } from '../services/member-access.service';

@ApiTags('Members & Users Access')
@ApiBearerAuth()
@Controller('users')
export class MemberAccessController {
  constructor(private readonly access: MemberAccessService) {}

  @Patch(':id/access')
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    resource: { type: 'member', param: 'id' },
  })
  @ApiOperation({ summary: 'Update app login access or resend credentials' })
  @ApiResponse({ status: 200, description: 'Access updated successfully' })
  @ApiResponse({ status: 404, description: 'Member not found' })
  async updateAccess(
    @Param('id') id: string,
    @Body() dto: UpdateAccessDto,
    @CurrentUser() currentUser: IAuthUser,
    @Ip() ipAddress: string,
  ) {
    return this.access.updateAccess(id, dto, currentUser, ipAddress);
  }
}
