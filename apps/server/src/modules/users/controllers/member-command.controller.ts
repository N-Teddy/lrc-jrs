import { type IAuthUser, UserRole } from '@jrs/shared';
import {
  Body,
  Controller,
  Delete,
  Headers,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Patch,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Authorize } from '../../../core/decorators/authorize.decorator';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { AVATAR_UPLOAD_LIMITS } from '../../media/upload-limits';
import { CreateMemberDto, UpdateMemberDto } from '../dto';
import { MemberCommandService } from '../services/member-command.service';

@ApiTags('Members & Users')
@ApiBearerAuth()
@Controller('users')
export class MemberCommandController {
  constructor(private readonly commands: MemberCommandService) {}

  @Post()
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    town: { source: 'body', key: 'homeTownId' },
  })
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'avatar', maxCount: 1 },
        { name: 'image', maxCount: 1 },
      ],
      { limits: AVATAR_UPLOAD_LIMITS },
    ),
  )
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({
    summary: 'Register a new community member with optional avatar upload',
  })
  @ApiResponse({ status: 201, description: 'Member registered successfully' })
  @ApiResponse({ status: 400, description: 'Age rule or quota violation' })
  @ApiResponse({ status: 409, description: 'Phone or email already exists' })
  async create(
    @Body() dto: CreateMemberDto,
    @UploadedFiles()
    files: {
      avatar?: Express.Multer.File[];
      image?: Express.Multer.File[];
    },
    @CurrentUser() currentUser: IAuthUser,
    @Headers('x-town-id') xTownId?: string,
  ) {
    const file = files?.avatar?.[0] || files?.image?.[0];
    return this.commands.createMember(dto, currentUser, xTownId, file);
  }

  @Patch('preferences/language')
  @ApiOperation({
    summary: 'Update preferred language (fr or en) for current user',
  })
  @ApiResponse({ status: 200, description: 'Language preference updated' })
  async updateLanguagePreference(
    @Body('language') language: 'fr' | 'en',
    @CurrentUser() currentUser: IAuthUser,
  ) {
    return this.commands.updateLanguagePreference(currentUser.id, language);
  }

  @Patch(':id')
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    resource: { type: 'member', param: 'id' },
  })
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'avatar', maxCount: 1 },
        { name: 'image', maxCount: 1 },
      ],
      { limits: AVATAR_UPLOAD_LIMITS },
    ),
  )
  @ApiConsumes('multipart/form-data', 'application/json')
  @ApiOperation({
    summary: 'Update member profile information with optional avatar upload',
  })
  @ApiResponse({ status: 200, description: 'Member updated successfully' })
  @ApiResponse({ status: 400, description: 'Validation or quota error' })
  @ApiResponse({ status: 404, description: 'Member not found' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateMemberDto,
    @UploadedFiles()
    files: {
      avatar?: Express.Multer.File[];
      image?: Express.Multer.File[];
    },
    @CurrentUser() currentUser: IAuthUser,
    @Ip() ipAddress: string,
  ) {
    const file = files?.avatar?.[0] || files?.image?.[0];
    return this.commands.updateMember(id, dto, currentUser, file, ipAddress);
  }

  @Delete(':id')
  @Authorize({
    roles: [UserRole.AP],
    action: 'write',
    resource: { type: 'member', param: 'id' },
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove a member (AP only)' })
  @ApiResponse({ status: 200, description: 'Member removed' })
  @ApiResponse({ status: 403, description: 'Forbidden (non-AP)' })
  @ApiResponse({ status: 404, description: 'Member not found' })
  async remove(
    @Param('id') id: string,
    @CurrentUser() currentUser: IAuthUser,
    @Ip() ipAddress: string,
  ) {
    return this.commands.deleteMember(id, currentUser, ipAddress);
  }
}
