import { Injectable } from '@nestjs/common';
import type { UserDocument } from '../../../database/schemas';
import { CredentialService } from '../../../shared/token';
import { UnitOfWork } from '../../../shared/unit-of-work.service';
import { PushDeviceService } from '../../notifications/push-device.service';
import { anonymizeUserRecord } from '../helpers/anonymize-user.util';
import { SessionRevocationService } from './session-revocation.service';

@Injectable()
export class MemberErasureService {
  constructor(
    private readonly credentials: CredentialService,
    private readonly pushDevices: PushDeviceService,
    private readonly sessionRevocation: SessionRevocationService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  /**
   * Removes everything that identifies or signs in the person, and keeps the
   * record so that attendance and transfers still count. `alongside` saves
   * related records in the same transaction.
   */
  async erase(
    user: UserDocument,
    label: 'Deleted member' | 'Deleted applicant',
    alongside?: () => Promise<void>,
  ): Promise<void> {
    const userId = user._id.toString();
    anonymizeUserRecord(user, label);
    await this.unitOfWork.run(async () => {
      await user.save();
      await this.credentials.remove(user._id);
      await this.pushDevices.removeAll(user._id);
      await this.sessionRevocation.revokeStored(userId);
      await alongside?.();
    });
    this.sessionRevocation.closeLive(userId);
  }
}
