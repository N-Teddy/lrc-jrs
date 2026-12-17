import { type IAuthUser, UserRole } from '@jrs/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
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
import { RecordAttendanceDto } from '../dto';
import { AttendanceService } from '../services/attendance.service';

@ApiTags('Activity Attendance')
@ApiBearerAuth()
@Controller('activities')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get(':id/attendance')
  @Authorize({ action: 'read', resource: { type: 'activity', param: 'id' } })
  @ApiOperation({
    summary: 'Get attendance roster and summary for an activity',
  })
  @ApiResponse({ status: 200, description: 'Attendance roster' })
  getAttendance(@Param('id') id: string, @CurrentUser() user: IAuthUser) {
    return this.attendance.getAttendance(id, undefined, undefined, user);
  }

  @Post(':id/attendance')
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    resource: { type: 'activity', param: 'id' },
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Record or update attendance (forbidden before activity has started)',
  })
  recordAttendance(
    @Param('id') id: string,
    @Body() dto: RecordAttendanceDto,
    @CurrentUser() user: IAuthUser,
  ) {
    return this.attendance.recordAttendance(id, dto, user);
  }

  @Post(':id/attendance/lock')
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    resource: { type: 'activity', param: 'id' },
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Finalize and lock attendance for an activity' })
  lockAttendance(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser() user: IAuthUser,
  ) {
    return this.attendance.lockAttendance(id, user, reason);
  }

  @Post(':id/attendance/unlock')
  @Authorize({
    roles: [UserRole.AP],
    action: 'write',
    resource: { type: 'activity', param: 'id' },
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Unlock finalized attendance for an activity (AP only)',
  })
  unlockAttendance(
    @Param('id') id: string,
    @Body('reason') reason: string,
    @CurrentUser() user: IAuthUser,
  ) {
    return this.attendance.unlockAttendance(id, user, reason);
  }
}
