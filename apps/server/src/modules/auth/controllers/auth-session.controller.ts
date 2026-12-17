import type { IAuthUser } from '@jrs/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../../core/decorators/current-user.decorator';
import { Public } from '../../../core/decorators/public.decorator';
import { SessionId } from '../../../core/decorators/session-id.decorator';
import { SetupToken } from '../../../core/decorators/setup-token.decorator';
import { SetupJwtAuthGuard } from '../../../core/guards/setup-jwt-auth.guard';
import type { UserDocument } from '../../../database/schemas';
import { CompleteSetupDto } from '../dto/complete-setup.dto';
import { LoginDto } from '../dto/login.dto';
import { RefreshTokenDto } from '../dto/refresh-token.dto';
import { AuthHelper } from '../helpers/auth.helper';
import { SessionService } from '../services/session.service';

@ApiTags('Auth Session')
@Controller('auth')
export class AuthSessionController {
  constructor(
    private readonly sessionService: SessionService,
    private readonly authHelper: AuthHelper,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Universal login with email or WhatsApp phone number',
  })
  @ApiResponse({ status: 200, description: 'Authentication successful' })
  @ApiResponse({
    status: 401,
    description: 'Invalid credentials or expired temp password',
  })
  async login(@Body() loginDto: LoginDto) {
    return this.sessionService.login(loginDto);
  }

  @SetupToken()
  @UseGuards(SetupJwtAuthGuard)
  @ApiBearerAuth()
  @Post('complete-setup')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Set permanent password after logging in with a temporary password',
  })
  async completeSetup(
    @CurrentUser('id') userId: string,
    @Body() completeSetupDto: CompleteSetupDto,
  ) {
    return this.sessionService.completeSetup(userId, completeSetupDto);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token and issue new access token' })
  async refresh(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.sessionService.refresh(refreshTokenDto);
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Sign this device out: its access and refresh tokens stop working, other devices stay signed in',
  })
  async logout(
    @CurrentUser() user: IAuthUser,
    @SessionId() sessionId: string | undefined,
    @Body() refreshTokenDto?: RefreshTokenDto,
  ) {
    return this.sessionService.logout(
      user.id,
      sessionId,
      refreshTokenDto?.refreshToken,
    );
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Get current authenticated user profile' })
  async me(@CurrentUser() user: UserDocument) {
    return this.authHelper.formatUserResponse(user);
  }
}
