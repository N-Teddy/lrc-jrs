import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Town, TownSchema, User, UserSchema } from '../../database/schemas';
import { TokenModule } from '../../shared/token';
import { MemberAccessController } from './controllers/member-access.controller';
import { MemberCommandController } from './controllers/member-command.controller';
import { MemberQueryController } from './controllers/member-query.controller';
import { MemberRoleController } from './controllers/member-role.controller';
import { MemberTransferController } from './controllers/member-transfer.controller';
import { TownLeadershipController } from './controllers/town-leadership.controller';
import { UserHelper } from './helpers/user.helper';
import { AccountPersistenceService } from './services/account-persistence.service';
import { BirthdayReminderService } from './services/birthday-reminder.service';
import { MemberAccessService } from './services/member-access.service';
import { MemberCommandService } from './services/member-command.service';
import { MemberQueryService } from './services/member-query.service';
import { MemberRoleService } from './services/member-role.service';
import { MemberTransferService } from './services/member-transfer.service';
import { PcQuotaService } from './services/pc-quota.service';
import { SessionRevocationService } from './services/session-revocation.service';
import { TemporaryCredentialService } from './services/temporary-credential.service';
import { TownLeadershipService } from './services/town-leadership.service';

@Module({
  imports: [
    TokenModule,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Town.name, schema: TownSchema },
    ]),
  ],
  controllers: [
    MemberQueryController,
    MemberCommandController,
    MemberAccessController,
    MemberTransferController,
    MemberRoleController,
    TownLeadershipController,
  ],
  providers: [
    UserHelper,
    AccountPersistenceService,
    MemberQueryService,
    MemberRoleService,
    MemberCommandService,
    MemberAccessService,
    MemberTransferService,
    PcQuotaService,
    SessionRevocationService,
    TemporaryCredentialService,
    TownLeadershipService,
    BirthdayReminderService,
  ],
  exports: [
    UserHelper,
    AccountPersistenceService,
    SessionRevocationService,
    TemporaryCredentialService,
    BirthdayReminderService,
    MongooseModule,
  ],
})
export class UsersModule {}
