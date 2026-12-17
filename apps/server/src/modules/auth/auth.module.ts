import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PassportModule } from '@nestjs/passport';
import { PublicAuthRateLimitModule } from '../../core/rate-limit/public-auth-rate-limit.module';
import { User, UserSchema } from '../../database/schemas';
import { TokenModule } from '../../shared/token';
import { UsersModule } from '../users/users.module';
import { AuthSessionController } from './controllers/auth-session.controller';
import { PasswordManagementController } from './controllers/password-management.controller';
import { PasswordRecoveryController } from './controllers/password-recovery.controller';
import { AuthHelper } from './helpers/auth.helper';
import { PasswordChangeService } from './services/password-change.service';
import { PasswordManagementService } from './services/password-management.service';
import { PasswordRecoveryService } from './services/password-recovery.service';
import { SessionService } from './services/session.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { SetupJwtStrategy } from './strategies/setup-jwt.strategy';

@Module({
  imports: [
    UsersModule,
    TokenModule,
    PublicAuthRateLimitModule,
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
  ],
  controllers: [
    AuthSessionController,
    PasswordRecoveryController,
    PasswordManagementController,
  ],
  providers: [
    SessionService,
    PasswordChangeService,
    PasswordRecoveryService,
    PasswordManagementService,
    JwtStrategy,
    SetupJwtStrategy,
    AuthHelper,
  ],
  exports: [JwtStrategy, SetupJwtStrategy, PassportModule],
})
export class AuthModule {}
