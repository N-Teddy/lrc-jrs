import { type IAuthUser, UserRole } from '@jrs/shared';
import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Authorize } from '../../../core/decorators/authorize.decorator';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { CreateActivityDto, UpdateActivityDto } from '../dto';
import { ActivityCommandService } from '../services/activity-command.service';

@ApiTags('Activities')
@ApiBearerAuth()
@Controller('activities')
export class ActivityCommandController {
  constructor(private readonly commands: ActivityCommandService) {}

  @Post()
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    town: { source: 'body', key: 'hostTownId' },
  })
  @HttpCode(HttpStatus.CREATED)
  @ApiResponse({ status: 201, description: 'Activity successfully created' })
  create(@Body() dto: CreateActivityDto, @CurrentUser() user: IAuthUser) {
    return this.commands.create(dto, user);
  }

  @Patch(':id')
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    resource: { type: 'activity', param: 'id' },
  })
  @ApiOperation({
    summary:
      'Update activity details with audit history on reschedules/relocations',
  })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateActivityDto,
    @CurrentUser() user: IAuthUser,
  ) {
    return this.commands.update(id, dto, user);
  }

  @Delete(':id')
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    resource: { type: 'activity', param: 'id' },
  })
  @ApiOperation({ summary: 'Soft delete an activity' })
  delete(@Param('id') id: string, @CurrentUser() user: IAuthUser) {
    return this.commands.delete(id, user);
  }
}
