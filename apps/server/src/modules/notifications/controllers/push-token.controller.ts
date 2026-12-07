import type { IAuthUser, RegisterPushTokenDto } from '@jrs/shared';
import {
  Body,
  Controller,
  Delete,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../../core/guards/jwt-auth.guard';
import { NotificationsService } from '../notifications.service';

@ApiTags('Push Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class PushTokenController {
  constructor(private readonly pushTokenService: NotificationsService) {}

  @Post('push-token')
  @ApiOperation({ summary: 'Register device push token' })
  async registerPushToken(
    @CurrentUser() user: IAuthUser,
    @Body() dto: RegisterPushTokenDto,
  ) {
    return this.pushTokenService.registerPushToken(user.id, dto);
  }

  @Delete('push-token/:token')
  @ApiOperation({ summary: 'Unregister device push token on logout' })
  async removePushToken(
    @CurrentUser() user: IAuthUser,
    @Param('token') token: string,
  ) {
    return this.pushTokenService.removePushToken(user.id, token);
  }
}
