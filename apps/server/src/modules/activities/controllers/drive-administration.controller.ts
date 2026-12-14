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
  Query,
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
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { Roles } from '../../../core/decorators/roles.decorator';
import { DriveAdministrationService } from '../services/drive-administration.service';

@ApiTags('Drive Administration')
@ApiBearerAuth()
@Controller('activities/report')
export class DriveAdministrationController {
  constructor(private readonly drive: DriveAdministrationService) {}

  @Get('folders')
  @ApiOperation({
    summary: 'List available Google Drive destination subfolders',
  })
  getFolders() {
    return this.drive.getFolders();
  }

  @Get('drive-files')
  @ApiOperation({
    summary: 'List files stored in Google Drive optionally filtered by folder',
  })
  getFiles(@Query('folderId') folderId?: string) {
    return this.drive.getFiles(folderId);
  }

  @Post('drive-upload')
  @Roles(UserRole.AP, UserRole.PC)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(AnyFilesInterceptor())
  @ApiConsumes('multipart/form-data')
  uploadFiles(
    @UploadedFiles() files: Express.Multer.File[],
    @Body('summary') summary: string,
    @Body('folderId') folderId: string,
    @CurrentUser() user: IAuthUser,
  ) {
    return this.drive.uploadFiles(files, folderId, summary, user);
  }

  @Delete('drive-file/:fileId')
  @Roles(UserRole.AP, UserRole.PC)
  @HttpCode(HttpStatus.OK)
  deleteFile(@Param('fileId') fileId: string, @CurrentUser() user: IAuthUser) {
    return this.drive.deleteFile(fileId, user);
  }

  @Post('drive-folders')
  @Roles(UserRole.AP, UserRole.PC)
  @HttpCode(HttpStatus.CREATED)
  createFolder(
    @Body('name') name: string,
    @Body('parentId') parentId?: string,
  ) {
    return this.drive.createFolder(name, parentId);
  }

  @Patch('drive-folders/:id')
  @Roles(UserRole.AP, UserRole.PC)
  renameFolder(@Param('id') id: string, @Body('name') name: string) {
    return this.drive.renameFolder(id, name);
  }

  @Delete('drive-folders/:id')
  @Roles(UserRole.AP, UserRole.PC)
  deleteFolder(@Param('id') id: string, @CurrentUser() user: IAuthUser) {
    return this.drive.deleteFolder(id, user);
  }

  @Get('drive-file/:fileId/stream')
  async stream(
    @Param('fileId') fileId: string,
    @CurrentUser() user: IAuthUser,
    @Res() response: Response,
  ) {
    return this.pipeFile(fileId, user, response, 'inline');
  }

  @Get('drive-file/:fileId/download')
  async download(
    @Param('fileId') fileId: string,
    @CurrentUser() user: IAuthUser,
    @Res() response: Response,
  ) {
    return this.pipeFile(fileId, user, response, 'attachment');
  }

  private async pipeFile(
    fileId: string,
    user: IAuthUser,
    response: Response,
    disposition: 'inline' | 'attachment',
  ) {
    const file = await this.drive.getFileStream(fileId, user);
    if (!file) {
      return response
        .status(HttpStatus.NOT_FOUND)
        .json({ message: 'File not found or unreachable' });
    }
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${encodeURIComponent(file.filename)}"`,
    );
    if (file.size) response.setHeader('Content-Length', file.size);
    file.stream.pipe(response);
  }
}
