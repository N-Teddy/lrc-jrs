import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PassportModule } from '@nestjs/passport';
import { User, UserSchema } from '../../database/schemas';
import { TokenModule } from '../../shared/token';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { SetupJwtStrategy } from './strategies/setup-jwt.strategy';

@Module({
  imports: [
    UsersModule,
    TokenModule,
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, SetupJwtStrategy],
  exports: [AuthService, JwtStrategy, SetupJwtStrategy, PassportModule],
})
export class AuthModule {}
