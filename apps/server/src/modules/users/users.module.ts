import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  SecurityAuditRecord,
  SecurityAuditSchema,
  Town,
  TownSchema,
  TownTransfer,
  TownTransferSchema,
  User,
  UserSchema,
} from '../../database/schemas';
import { TokenModule } from '../../shared/token';
import { MemberAccessController } from './controllers/member-access.controller';
import { MemberCommandController } from './controllers/member-command.controller';
import { MemberQueryController } from './controllers/member-query.controller';
import { MemberRoleController } from './controllers/member-role.controller';
import { MemberTransferController } from './controllers/member-transfer.controller';
import { SecurityAuditController } from './controllers/security-audit.controller';
import { TownLeadershipController } from './controllers/town-leadership.controller';
import { UserHelper } from './helpers/user.helper';
import { AccountPersistenceService } from './services/account-persistence.service';
import { BirthdayReminderService } from './services/birthday-reminder.service';
import { MemberAccessService } from './services/member-access.service';
import { MemberAccountService } from './services/member-account.service';
import { MemberCommandService } from './services/member-command.service';
import { MemberErasureService } from './services/member-erasure.service';
import { MemberLookup } from './services/member-lookup.service';
import { MemberQueryService } from './services/member-query.service';
import { MemberRoleService } from './services/member-role.service';
import { MemberTransferService } from './services/member-transfer.service';
import { PcQuotaService } from './services/pc-quota.service';
import { SecurityAuditService } from './services/security-audit.service';
import { SessionRevocationService } from './services/session-revocation.service';
import { TemporaryCredentialService } from './services/temporary-credential.service';
import { TownLeadershipService } from './services/town-leadership.service';
import { TransferLedgerService } from './services/transfer-ledger.service';

@Module({
  imports: [
    TokenModule,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Town.name, schema: TownSchema },
      { name: TownTransfer.name, schema: TownTransferSchema },
      { name: SecurityAuditRecord.name, schema: SecurityAuditSchema },
    ]),
  ],
  controllers: [
    MemberQueryController,
    MemberCommandController,
    MemberAccessController,
    MemberTransferController,
    SecurityAuditController,
    MemberRoleController,
    TownLeadershipController,
  ],
  providers: [
    UserHelper,
    AccountPersistenceService,
    MemberAccountService,
    MemberErasureService,
    MemberLookup,
    MemberQueryService,
    MemberRoleService,
    MemberCommandService,
    MemberAccessService,
    MemberTransferService,
    PcQuotaService,
    SessionRevocationService,
    SecurityAuditService,
    TemporaryCredentialService,
    TownLeadershipService,
    TransferLedgerService,
    BirthdayReminderService,
  ],
  exports: [
    UserHelper,
    AccountPersistenceService,
    MemberAccountService,
    MemberErasureService,
    MemberLookup,
    SessionRevocationService,
    SecurityAuditService,
    TemporaryCredentialService,
    TransferLedgerService,
    BirthdayReminderService,
    MongooseModule,
  ],
})
export class UsersModule {}
