import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../../core/guards/jwt-auth.guard';
import { ChangePasswordDto } from '../dto/change-password.dto';
import { PasswordManagementService } from '../services/password-management.service';

@ApiTags('Auth Password Management')
@Controller('auth')
export class PasswordManagementController {
  constructor(
    private readonly passwordManagementService: PasswordManagementService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change password for authenticated user' })
  async changePassword(
    @CurrentUser('id') userId: string,
    @Body() changePasswordDto: ChangePasswordDto,
  ) {
    return this.passwordManagementService.changePassword(
      userId,
      changePasswordDto,
    );
  }
}
