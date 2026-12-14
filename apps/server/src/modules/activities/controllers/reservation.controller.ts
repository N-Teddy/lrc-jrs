import { ErrorCode, type IAuthUser, UserRole } from '@jrs/shared';
import {
  Body,
  Controller,
  Get,
  HttpException,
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
import {
  CreateReservationLinkDto,
  ReserveDto,
  UpdateReservationSettingsDto,
} from '../dto';
import { ReservationService } from '../services/reservation.service';

@ApiTags('Activity Reservations')
@Controller()
export class ReservationController {
  private static readonly publicRateBuckets = new Map<
    string,
    { startedAt: number; count: number }
  >();
  constructor(private readonly reservations: ReservationService) {}

  @Get('reservation-settings')
  @ApiBearerAuth()
  @Authorize({ roles: [UserRole.AP, UserRole.PC], action: 'read' })
  getSettings() {
    return this.reservations.getSettings();
  }

  @Patch('reservation-settings')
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
  search(
    @Param('token') token: string,
    @Query('q') query = '',
    @Req() request: Request,
  ) {
    this.applyPublicRateLimit(token, request);
    return this.reservations.searchMembers(token, query);
  }

  @Public()
  @Post('public/reservations/:token')
  reserve(
    @Param('token') token: string,
    @Body() dto: ReserveDto,
    @Req() request: Request,
  ) {
    this.applyPublicRateLimit(token, request);
    return this.reservations.reserve(token, dto);
  }

  private applyPublicRateLimit(token: string, request: Request): void {
    const now = Date.now();
    const key = `${request.ip ?? request.socket.remoteAddress ?? 'unknown'}:${token}`;
    const bucket = ReservationController.publicRateBuckets.get(key);
    if (!bucket || now - bucket.startedAt >= 60_000) {
      ReservationController.publicRateBuckets.set(key, {
        startedAt: now,
        count: 1,
      });
      if (ReservationController.publicRateBuckets.size > 10_000) {
        for (const [
          entryKey,
          value,
        ] of ReservationController.publicRateBuckets) {
          if (now - value.startedAt >= 60_000)
            ReservationController.publicRateBuckets.delete(entryKey);
        }
      }
      return;
    }
    bucket.count += 1;
    if (bucket.count > 60)
      throw new HttpException(
        { errorCode: ErrorCode.RESERVATION_RATE_LIMITED },
        429,
      );
  }
}
