import { Module } from '@nestjs/common';
import { JwtModule, type JwtSignOptions } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AppConfigService } from '../../core/config/config.service';
import {
  PasswordResetToken,
  PasswordResetTokenSchema,
  RefreshToken,
  RefreshTokenSchema,
  User,
  UserCredential,
  UserCredentialSchema,
  UserSchema,
} from '../../database/schemas';
import { CredentialService } from './credential.service';
import { PasswordResetTokenService } from './password-reset-token.service';
import { SessionAuthenticator } from './session-authenticator.service';
import { TokenService } from './token.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: RefreshToken.name, schema: RefreshTokenSchema },
      { name: PasswordResetToken.name, schema: PasswordResetTokenSchema },
      { name: UserCredential.name, schema: UserCredentialSchema },
    ]),
    JwtModule.registerAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        secret: config.jwt.secret,
        signOptions: {
          expiresIn: config.jwt.expiresIn as JwtSignOptions['expiresIn'],
        },
      }),
    }),
  ],
  providers: [
    TokenService,
    SessionAuthenticator,
    CredentialService,
    PasswordResetTokenService,
  ],
  exports: [
    TokenService,
    SessionAuthenticator,
    CredentialService,
    PasswordResetTokenService,
    JwtModule,
  ],
})
export class TokenModule {}
