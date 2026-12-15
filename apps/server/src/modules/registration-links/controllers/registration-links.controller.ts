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
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthorizedTownScope } from '../../../core/access/access-policy.types';
import { Authorize } from '../../../core/decorators/authorize.decorator';
import { AuthorizedScope } from '../../../core/decorators/authorized-scope.decorator';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { ReviewMemberDto } from '../../users/dto';
import { ApplicantService } from '../../users/services/applicant.service';
import { CreateRegistrationLinkDto } from '../dto';
import { RegistrationLinksService } from '../services/registration-links.service';

@ApiTags('Registration Links & Intake')
@ApiBearerAuth()
@Controller('registration-links')
export class RegistrationLinksController {
  constructor(
    private readonly registrationLinksService: RegistrationLinksService,
    private readonly applicants: ApplicantService,
  ) {}

  @Post()
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    town: { source: 'body', key: 'homeTownId' },
  })
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Generate a new expiring registration link' })
  @ApiResponse({
    status: 201,
    description: 'Registration link created successfully',
  })
  async createLink(
    @Body() dto: CreateRegistrationLinkDto,
    @CurrentUser() currentUser: IAuthUser,
  ) {
    return this.registrationLinksService.createLink(dto, currentUser);
  }

  @Get()
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'read',
    town: { source: 'query', key: 'townId' },
  })
  @ApiOperation({
    summary: 'Get all registration links for current town or leader',
  })
  @ApiResponse({ status: 200, description: 'List of registration links' })
  async getLinks(
    @AuthorizedScope() scope: AuthorizedTownScope,
    @CurrentUser() currentUser: IAuthUser,
  ) {
    return this.registrationLinksService.getLinks(scope, currentUser);
  }

  @Delete(':id')
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    resource: { type: 'registration-link', param: 'id' },
  })
  @ApiOperation({
    summary: 'Deactivate an active registration link immediately',
  })
  @ApiResponse({ status: 200, description: 'Link deactivated' })
  async deactivateLink(
    @Param('id') id: string,
    @CurrentUser() currentUser: IAuthUser,
  ) {
    return this.registrationLinksService.deactivateLink(id, currentUser);
  }

  @Get('pending-reviews')
  @Authorize({
    roles: [UserRole.AP, UserRole.PC, UserRole.MEMBER],
    action: 'read',
    town: { source: 'query', key: 'townId' },
  })
  @ApiOperation({
    summary: 'List members submitted via intake awaiting leader review',
  })
  @ApiResponse({ status: 200, description: 'List of members pending review' })
  async getPendingReviews(
    @AuthorizedScope() scope: AuthorizedTownScope,
    @CurrentUser() currentUser: IAuthUser,
  ) {
    return this.applicants.getPending(scope, currentUser);
  }

  @Patch('review/:memberId')
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    resource: { type: 'member', param: 'memberId' },
  })
  @ApiOperation({ summary: 'Approve or reject a submitted member intake' })
  @ApiResponse({ status: 200, description: 'Review decision processed' })
  async reviewMember(
    @Param('memberId') memberId: string,
    @Body() dto: ReviewMemberDto,
    @CurrentUser() currentUser: IAuthUser,
  ) {
    return this.applicants.review(memberId, dto, currentUser);
  }
}
