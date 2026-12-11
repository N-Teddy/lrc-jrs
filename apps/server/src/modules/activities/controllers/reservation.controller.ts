import { type IAuthUser, UserRole } from '@jrs/shared';
import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsMongoId, IsOptional, IsString } from 'class-validator';
import { Authorize } from '../../../core/decorators/authorize.decorator';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { Public } from '../../../core/decorators/public.decorator';
import { CreateReservationLinkDto, UpdateReservationSettingsDto } from '../dto';
import { ReservationService } from '../services/reservation.service';

class ReserveDto {
  @IsOptional() @IsMongoId() memberId?: string;
  @IsOptional() @IsString() fullName?: string;
}

@ApiTags('Activity Reservations')
@Controller()
export class ReservationController {
  constructor(private readonly reservations: ReservationService) {}

  @Get('reservation-settings')
  @ApiBearerAuth()
  @Authorize({ roles: [UserRole.AP, UserRole.PC], action: 'read' })
  getSettings() {
    return this.reservations.getSettings();
  }

  @Put('reservation-settings')
  @ApiBearerAuth()
  @Authorize({ roles: [UserRole.AP, UserRole.PC], action: 'write' })
  updateSettings(@Body() dto: UpdateReservationSettingsDto) {
    return this.reservations.updateSettings(dto);
  }

  @Post('reservation-links')
  @ApiBearerAuth()
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    town: { source: 'body', key: 'townId' },
  })
  createLink(
    @Body() dto: CreateReservationLinkDto,
    @CurrentUser() user: IAuthUser,
  ) {
    return this.reservations.createLink(dto, user);
  }

  @Get('activities/:id/reservation-links')
  @ApiBearerAuth()
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'read',
    resource: { type: 'activity', param: 'id' },
  })
  getTownLinks(@Param('id') id: string, @CurrentUser() user: IAuthUser) {
    return this.reservations.getTownLinks(id, user);
  }

  @Public()
  @Get('public/reservations/:token')
  getPublicInfo(@Param('token') token: string) {
    return this.reservations.getPublicInfo(token);
  }

  @Public()
  @Get('public/reservations/:token/search')
  search(@Param('token') token: string, @Query('q') query = '') {
    return this.reservations.searchMembers(token, query);
  }

  @Public()
  @Post('public/reservations/:token')
  reserve(@Param('token') token: string, @Body() dto: ReserveDto) {
    return this.reservations.reserve(token, dto);
  }
}
