import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { type Model } from 'mongoose';
import { AppConfigService } from '../../core/config/config.service';
import {
  Activity,
  type ActivityDocument,
  IntakeStatus,
  User,
  type UserDocument,
} from '../../database/schemas';
import { UnitOfWork } from '../../shared/unit-of-work.service';
import { DriveFileService } from '../media/providers/google-drive/drive-file.service';
import { anonymizeUserRecord } from '../users/helpers/anonymize-user.util';
import { SessionRevocationService } from '../users/services/session-revocation.service';

@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);

  constructor(
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
    @InjectModel(Activity.name)
    private readonly activities: Model<ActivityDocument>,
    private readonly config: AppConfigService,
    private readonly driveFiles: DriveFileService,
    private readonly sessions: SessionRevocationService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_2AM, { timeZone: 'UTC' })
  async runDailyRetention(): Promise<void> {
    await this.anonymizeExpiredApplicants();
    await this.removeExpiredActivityReports();
  }

  private async anonymizeExpiredApplicants(): Promise<void> {
    const cutoff = this.daysAgo(this.config.retention.rejectedApplicantDays);
    const expired = await this.users
      .find({
        isAnonymized: { $ne: true },
        intakeStatus: IntakeStatus.REJECTED,
        $or: [
          { intakeRejectedAt: { $lte: cutoff } },
          { intakeRejectedAt: { $exists: false }, updatedAt: { $lte: cutoff } },
        ],
      })
      .limit(100)
      .exec();

    for (const user of expired) {
      try {
        const userId = user._id.toString();
        anonymizeUserRecord(user, 'Deleted applicant');
        await this.unitOfWork.run(async () => {
          await user.save();
          await this.sessions.revokeStored(userId);
        });
        this.sessions.closeLive(userId);
      } catch {
        this.logger.warn(`Rejected-applicant retention failed for ${user._id}`);
      }
    }
  }

  private async removeExpiredActivityReports(): Promise<void> {
    if (!this.driveFiles.isConfigured()) return;
    const cutoff = this.daysAgo(this.config.retention.deletedActivityDays);
    const expired = await this.activities
      .find({
        isDeleted: true,
        $or: [
          { deletedAt: { $lte: cutoff } },
          { deletedAt: { $exists: false }, updatedAt: { $lte: cutoff } },
        ],
      })
      .limit(50)
      .exec();

    for (const activity of expired) {
      const fileIds = new Set(
        (activity.reports ?? []).map((report) => report.fileId),
      );
      try {
        for (const fileId of fileIds) {
          try {
            await this.driveFiles.deleteFile(fileId);
          } catch (error) {
            if (
              (error as { response?: { status?: number } }).response?.status !==
              404
            ) {
              throw error;
            }
          }
        }
        activity.deletedAt ??= activity.updatedAt;
        activity.reports = [];
        await activity.save();
      } catch {
        this.logger.warn(
          `Deleted-activity report cleanup failed for ${activity._id}`,
        );
      }
    }
  }

  private daysAgo(days: number): Date {
    const cutoff = new Date();
    cutoff.setUTCDate(cutoff.getUTCDate() - days);
    return cutoff;
  }
}
