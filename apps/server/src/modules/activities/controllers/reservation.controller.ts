import { ErrorCode, type IAuthUser, UserRole } from '@jrs/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Authorize } from '../../../core/decorators/authorize.decorator';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { Public } from '../../../core/decorators/public.decorator';
import { AppException } from '../../../core/exceptions/app.exception';
import { PublicRateLimitService } from '../../../core/rate-limit/public-rate-limit.service';
import {
  CreateReservationLinkDto,
  ReserveDto,
  StaffReserveDto,
  UpdateReservationSettingsDto,
} from '../dto';
import { ReservationService } from '../services/reservation.service';

/** Higher than for sign-in: one phone may reserve for a whole group. */
const MAX_RESERVATIONS_PER_MINUTE = 60;

@ApiTags('Activity Reservations')
@Controller()
export class ReservationController {
  constructor(
    private readonly reservations: ReservationService,
    private readonly rateLimits: PublicRateLimitService,
  ) {}

  @Get('reservation-settings')
  @ApiBearerAuth()
  @Authorize({ roles: [UserRole.AP, UserRole.PC], action: 'read' })
  getSettings() {
    return this.reservations.getSettings();
  }

  @Patch('reservation-settings')
  @ApiBearerAuth()
  @Authorize({ roles: [UserRole.AP], action: 'write' })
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

  @Delete('activities/:id/reservation-links/:linkId')
  @ApiBearerAuth()
  @Authorize({ roles: [UserRole.AP, UserRole.PC], action: 'write' })
  deactivateLink(
    @Param('id') id: string,
    @Param('linkId') linkId: string,
    @CurrentUser() user: IAuthUser,
  ) {
    return this.reservations.deactivateLink(id, linkId, user);
  }

  @Get('activities/:id/reservations')
  @ApiBearerAuth()
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'read',
    resource: { type: 'activity', param: 'id' },
  })
  getActivityReservations(@Param('id') id: string) {
    return this.reservations.getActivityReservations(id);
  }

  /** Reserves for someone from the app, who may be picked among the members. */
  @Post('activities/:id/reservations')
  @ApiBearerAuth()
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'write',
    town: { source: 'body', key: 'townId' },
  })
  reserveFromApp(@Param('id') id: string, @Body() dto: StaffReserveDto) {
    return this.reservations.reserveFromApp(id, dto);
  }

  @Delete('activities/:id/reservations/:reservationId')
  @ApiBearerAuth()
  @Authorize({ roles: [UserRole.AP, UserRole.PC], action: 'write' })
  removeReservation(
    @Param('id') id: string,
    @Param('reservationId') reservationId: string,
    @CurrentUser() user: IAuthUser,
  ) {
    return this.reservations.removeReservation(id, reservationId, user);
  }

  @Get('activities/:id/reservation-members')
  @ApiBearerAuth()
  @Authorize({
    roles: [UserRole.AP, UserRole.PC],
    action: 'read',
    resource: { type: 'activity', param: 'id' },
  })
  searchActivityMembers(@Param('id') id: string, @Query('q') query = '') {
    return this.reservations.searchActivityMembers(id, query);
  }

  @Public()
  @Get('public/reservations/:token')
  getPublicInfo(@Param('token') token: string) {
    return this.reservations.getPublicInfo(token);
  }

  @Public()
  @Post('public/reservations/:token')
  async reserve(
    @Param('token') token: string,
    @Body() dto: ReserveDto,
    @Req() request: Request,
  ) {
    const ip = request.ip ?? request.socket.remoteAddress ?? 'unknown';
    const allowed = await this.rateLimits.consume(
      'reservation',
      `${ip}:${token}`,
      MAX_RESERVATIONS_PER_MINUTE,
    );
    if (!allowed) {
      throw new AppException(
        ErrorCode.RESERVATION_RATE_LIMITED,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return this.reservations.reserve(token, dto);
  }
}
