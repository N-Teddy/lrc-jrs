import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  PasswordResetToken,
  PasswordResetTokenSchema,
  RefreshToken,
  RefreshTokenSchema,
  Town,
  TownSchema,
  User,
  UserSchema,
} from '../../database/schemas';
import { MemberAccessController } from './controllers/member-access.controller';
import { MemberCommandController } from './controllers/member-command.controller';
import { MemberQueryController } from './controllers/member-query.controller';
import { MemberTransferController } from './controllers/member-transfer.controller';
import { TownLeadershipController } from './controllers/town-leadership.controller';
import { AccountPersistenceService } from './services/account-persistence.service';
import { BirthdayReminderService } from './services/birthday-reminder.service';
import { MemberAccessService } from './services/member-access.service';
import { MemberCommandService } from './services/member-command.service';
import { MemberQueryService } from './services/member-query.service';
import { MemberTransferService } from './services/member-transfer.service';
import { TownLeadershipService } from './services/town-leadership.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Town.name, schema: TownSchema },
      { name: RefreshToken.name, schema: RefreshTokenSchema },
      { name: PasswordResetToken.name, schema: PasswordResetTokenSchema },
    ]),
  ],
  controllers: [
    MemberQueryController,
    MemberCommandController,
    MemberAccessController,
    MemberTransferController,
    TownLeadershipController,
  ],
  providers: [
    AccountPersistenceService,
    MemberQueryService,
    MemberCommandService,
    MemberAccessService,
    MemberTransferService,
    TownLeadershipService,
    BirthdayReminderService,
  ],
  exports: [
    AccountPersistenceService,
    MemberQueryService,
    MemberCommandService,
    MemberAccessService,
    MemberTransferService,
    TownLeadershipService,
    BirthdayReminderService,
    MongooseModule,
  ],
})
export class UsersModule {}
