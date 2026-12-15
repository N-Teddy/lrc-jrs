import { type IAuthUser, UserRole } from '@jrs/shared';
import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Authorize } from '../../../core/decorators/authorize.decorator';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { REPORT_UPLOAD_LIMITS } from '../../media/upload-limits';
import { ActivityReportService } from '../services/activity-report.service';

@ApiTags('Activity Reports')
@ApiBearerAuth()
@Controller('activities')
export class ActivityReportsController {
  constructor(private readonly reports: ActivityReportService) {}

  @Post(':id/report')
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    resource: { type: 'activity', param: 'id' },
  })
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(AnyFilesInterceptor({ limits: REPORT_UPLOAD_LIMITS }))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary:
      'Upload one or multiple activity reports to Google Drive (only available after activity is completed)',
  })
  uploadReport(
    @Param('id') id: string,
    @UploadedFiles() files: Express.Multer.File[],
    @Body('summary') summary: string,
    @Body('folderId') folderId: string,
    @Body('uploadId') uploadId: string,
    @CurrentUser() user: IAuthUser,
  ) {
    return this.reports.uploadReports(
      id,
      files,
      summary,
      user,
      folderId,
      uploadId,
    );
  }

  @Delete(':id/report/:fileId')
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    resource: { type: 'activity', param: 'id' },
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete a specific activity report file from Google Drive',
  })
  deleteReportFile(
    @Param('id') id: string,
    @Param('fileId') fileId: string,
    @CurrentUser() user: IAuthUser,
  ) {
    return this.reports.deleteReport(id, user, fileId);
  }

  @Delete(':id/report')
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    resource: { type: 'activity', param: 'id' },
  })
  @HttpCode(HttpStatus.OK)
  @ApiResponse({ status: 200, description: 'Reports removed' })
  deleteReport(
    @Param('id') id: string,
    @Query('fileId') fileId: string | undefined,
    @CurrentUser() user: IAuthUser,
  ) {
    return this.reports.deleteReport(id, user, fileId);
  }
}
