import { type IAuthUser, UserRole } from '@jrs/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Res,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Authorize } from '../../../core/decorators/authorize.decorator';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { REPORT_UPLOAD_LIMITS } from '../../media/upload-limits';
import { DriveAdministrationService } from '../services/drive-administration.service';

@ApiTags('Drive Administration')
@ApiBearerAuth()
@Controller('activities/report')
export class DriveAdministrationController {
  constructor(private readonly drive: DriveAdministrationService) {}

  @Get('folders')
  @Authorize({ roles: [UserRole.AP] })
  @ApiOperation({
    summary: 'List available Google Drive destination subfolders',
  })
  getFolders() {
    return this.drive.getFolders();
  }

  @Get('drive-files')
  @Authorize({ roles: [UserRole.AP] })
  @ApiOperation({
    summary: 'List files stored in Google Drive optionally filtered by folder',
  })
  getFiles() {
    return this.drive.getFiles();
  }

  @Post('drive-upload')
  @Authorize({ roles: [UserRole.AP, UserRole.PC] })
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(AnyFilesInterceptor({ limits: REPORT_UPLOAD_LIMITS }))
  @ApiConsumes('multipart/form-data')
  uploadFiles(
    @UploadedFiles() files: Express.Multer.File[],
    @Body('folderId') folderId: string,
    @CurrentUser() user: IAuthUser,
  ) {
    return this.drive.uploadFiles(files, folderId, user);
  }

  @Delete('drive-file/:fileId')
  @Authorize({ roles: [UserRole.AP] })
  @HttpCode(HttpStatus.OK)
  deleteFile(@Param('fileId') fileId: string, @CurrentUser() user: IAuthUser) {
    return this.drive.deleteFile(fileId, user);
  }

  @Post('drive-folders')
  @Authorize({ roles: [UserRole.AP] })
  @HttpCode(HttpStatus.CREATED)
  createFolder(
    @Body('name') name: string,
    @Body('parentId') parentId?: string,
  ) {
    return this.drive.createFolder(name, parentId);
  }

  @Patch('drive-folders/:id')
  @Authorize({ roles: [UserRole.AP] })
  renameFolder(@Param('id') id: string, @Body('name') name: string) {
    return this.drive.renameFolder(id, name);
  }

  @Delete('drive-folders/:id')
  @Authorize({ roles: [UserRole.AP] })
  deleteFolder(@Param('id') id: string) {
    return this.drive.deleteFolder(id);
  }

  @Get('drive-file/:fileId/stream')
  async stream(
    @Param('fileId') fileId: string,
    @CurrentUser() user: IAuthUser,
    @Res() response: Response,
  ) {
    return this.pipeFile(fileId, user, response);
  }

  @Get('drive-file/:fileId/download')
  async download(
    @Param('fileId') fileId: string,
    @CurrentUser() user: IAuthUser,
    @Res() response: Response,
  ) {
    return this.pipeFile(fileId, user, response);
  }

  private async pipeFile(fileId: string, user: IAuthUser, response: Response) {
    const file = await this.drive.getFileStream(fileId, user);
    if (!file) {
      return response
        .status(HttpStatus.NOT_FOUND)
        .json({ message: 'File not found or unreachable' });
    }
    response.setHeader('Content-Type', 'application/octet-stream');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader(
      'Content-Security-Policy',
      "sandbox; default-src 'none'",
    );
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(file.filename)}"`,
    );
    if (file.size) response.setHeader('Content-Length', file.size);
    file.stream.pipe(response);
  }
}
