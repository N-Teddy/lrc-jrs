import type {
  IAuthUser,
  INotification,
  NotificationStatsDto,
  OperationResult,
} from '@jrs/shared';
import { Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { NotificationListQueryDto } from '../dto/notification-list-query.dto';
import { NotificationsService } from '../notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationInboxController {
  constructor(private readonly inboxService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'Get paginated notifications for current user' })
  async getNotifications(
    @CurrentUser() user: IAuthUser,
    @Query() query: NotificationListQueryDto,
  ) {
    return this.inboxService.getUserNotifications(user.id, query);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get unread notification count' })
  async getUnreadCount(
    @CurrentUser() user: IAuthUser,
  ): Promise<NotificationStatsDto> {
    const unreadCount = await this.inboxService.getUnreadCount(user.id);
    return { unreadCount };
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark single notification as read' })
  async markAsRead(
    @CurrentUser() user: IAuthUser,
    @Param('id') id: string,
  ): Promise<OperationResult<INotification>> {
    return this.inboxService.markAsRead(user.id, id);
  }

  @Patch('mark-all-read')
  @ApiOperation({ summary: 'Mark all unread notifications as read' })
  async markAllAsRead(@CurrentUser() user: IAuthUser) {
    return this.inboxService.markAllAsRead(user.id);
  }
}
