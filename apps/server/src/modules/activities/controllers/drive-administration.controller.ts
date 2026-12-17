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
import { REPORT_UPLOAD_OPTIONS } from '../../media/upload-limits';
import { DriveAdministrationService } from '../services/drive-administration.service';

@ApiTags('Drive Administration')
@ApiBearerAuth()
@Controller('activities/report')
export class DriveAdministrationController {
  constructor(private readonly drive: DriveAdministrationService) {}

  /** A MEMBER may look at their own town's files, never change them. */
  @Get('folders')
  @Authorize({ roles: [UserRole.AP, UserRole.PC, UserRole.MEMBER] })
  @ApiOperation({
    summary: 'List available Google Drive destination subfolders',
  })
  getFolders(@CurrentUser() user: IAuthUser) {
    return this.drive.getFolders(user);
  }

  @Get('drive-files')
  @Authorize({ roles: [UserRole.AP, UserRole.PC, UserRole.MEMBER] })
  @ApiOperation({
    summary: 'List files stored in Google Drive',
  })
  getFiles(@CurrentUser() user: IAuthUser) {
    return this.drive.getFiles(user);
  }

  @Post('drive-upload')
  @Authorize({ roles: [UserRole.AP, UserRole.PC] })
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(AnyFilesInterceptor(REPORT_UPLOAD_OPTIONS))
  @ApiConsumes('multipart/form-data')
  uploadFiles(
    @UploadedFiles() files: Express.Multer.File[],
    @Body('folderId') folderId: string,
    @CurrentUser() user: IAuthUser,
  ) {
    return this.drive.uploadFiles(files, folderId, user);
  }

  @Delete('drive-file/:fileId')
  @Authorize({ roles: [UserRole.AP, UserRole.PC] })
  @HttpCode(HttpStatus.OK)
  deleteFile(@Param('fileId') fileId: string, @CurrentUser() user: IAuthUser) {
    return this.drive.deleteFile(fileId, user);
  }

  @Post('drive-folders')
  @Authorize({ roles: [UserRole.AP, UserRole.PC] })
  @HttpCode(HttpStatus.CREATED)
  createFolder(
    @Body('name') name: string,
    @Body('parentId') parentId: string | undefined,
    @CurrentUser() user: IAuthUser,
  ) {
    return this.drive.createFolder(name, parentId, user);
  }

  @Patch('drive-folders/:id')
  @Authorize({ roles: [UserRole.AP, UserRole.PC] })
  renameFolder(
    @Param('id') id: string,
    @Body('name') name: string,
    @CurrentUser() user: IAuthUser,
  ) {
    return this.drive.renameFolder(id, name, user);
  }

  @Delete('drive-folders/:id')
  @Authorize({ roles: [UserRole.AP, UserRole.PC] })
  deleteFolder(@Param('id') id: string, @CurrentUser() user: IAuthUser) {
    return this.drive.deleteFolder(id, user);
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
