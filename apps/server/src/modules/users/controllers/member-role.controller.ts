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
import { UpdateMemberRoleDto } from '../dto';
import { MemberRoleService } from '../services/member-role.service';

@ApiTags('Members & Users Roles')
@ApiBearerAuth()
@Controller('users')
export class MemberRoleController {
  constructor(private readonly roles: MemberRoleService) {}

  @Patch(':id/role')
  @Authorize({
    roles: [UserRole.AP],
    action: 'write',
    resource: { type: 'member', param: 'id' },
  })
  @ApiOperation({ summary: 'Assign a member role (AP only)' })
  @ApiResponse({ status: 200, description: 'Member role updated' })
  @ApiResponse({ status: 403, description: 'Forbidden or self-role change' })
  updateRole(
    @Param('id') id: string,
    @Body() dto: UpdateMemberRoleDto,
    @CurrentUser() actor: IAuthUser,
    @Ip() ipAddress: string,
  ) {
    return this.roles.updateRole(id, dto, actor, ipAddress);
  }
}
