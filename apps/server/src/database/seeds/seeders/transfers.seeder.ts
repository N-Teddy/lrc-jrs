import { UserRole } from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import { PhoneSanitizer } from '../../../core/utils/phone-sanitizer.util';
import {
  type TownDocument,
  TownTransfer,
  type TownTransferDocument,
  type UserDocument,
} from '../../schemas';
import {
  SAMPLE_TRANSFER_INITIATORS,
  SAMPLE_TRANSFER_REASONS,
  SEED_NAMED_MEMBER_TRANSFERS,
  SEED_UNNAMED_MEMBER_TRANSFERS,
  type SeedMemberTransferPlan,
} from '../data/transfers.data';

export interface TransferredMemberSummary {
  fullName: string;
  phoneNumber: string;
  role: string;
  originTownCode: string;
  currentTownCode: string;
  totalTransfers: number;
  lastReason: string;
  transferredBy: string;
}

export interface TransfersSeedResult {
  transferredMembersCount: number;
  totalTransfersCount: number;
  summaries: TransferredMemberSummary[];
}

type SeedTransfer = Pick<
  TownTransfer,
  | 'memberId'
  | 'fromTownId'
  | 'toTownId'
  | 'transferredAt'
  | 'transferredBy'
  | 'reason'
>;

@Injectable()
export class TransfersSeeder {
  private readonly logger = new Logger(TransfersSeeder.name);

  constructor(
    @InjectModel('User') private readonly userModel: Model<UserDocument>,
    @InjectModel('Town') private readonly townModel: Model<TownDocument>,
    @InjectModel(TownTransfer.name)
    private readonly transferModel: Model<TownTransferDocument>,
  ) {}

  /**
   * Seeds realistic town transfers strictly for non-AP and non-PC members.
   * Ensures that neither APs nor PCs have their hub transferred.
   */
  async seed(
    townMap?: Map<string, Types.ObjectId>,
    options: {
      clean?: boolean;
      targetCount?: number;
    } = {},
  ): Promise<TransfersSeedResult> {
    const targetCount = options.targetCount ?? 13;

    // 1. Resolve towns and code <-> ID mappings
    const resolvedTownMap = townMap || (await this.buildTownMap());
    const idToCodeMap = new Map<string, string>();
    for (const [code, id] of resolvedTownMap.entries()) {
      idToCodeMap.set(id.toString(), code);
    }

    if (options.clean) {
      this.logger.warn(
        'Cleaning / resetting transfer histories for non-AP & non-PC members...',
      );
      await this.resetTransfers();
    }

    const summaries: TransferredMemberSummary[] = [];
    const processedUserIds = new Set<string>();

    const allPlans: SeedMemberTransferPlan[] = [
      ...SEED_NAMED_MEMBER_TRANSFERS,
      ...SEED_UNNAMED_MEMBER_TRANSFERS,
    ];

    // 2. Process predefined seed transfer plans
    for (const plan of allPlans) {
      const queryOr: Array<Record<string, any>> = [];
      if (plan.identifier.phoneNumber) {
        const sanitized = PhoneSanitizer.toInternationalDigits(
          plan.identifier.phoneNumber,
        );
        queryOr.push({ phoneNumber: sanitized });
        queryOr.push({ phoneNumber: plan.identifier.phoneNumber });
      }
      if (plan.identifier.email) {
        queryOr.push({ email: plan.identifier.email.toLowerCase().trim() });
      }

      if (!queryOr.length) continue;

      const user = await this.userModel.findOne({ $or: queryOr }).exec();
      if (!user) {
        this.logger.debug(
          `Member for plan "${plan.memberName || plan.identifier.phoneNumber}" not found. Skipping.`,
        );
        continue;
      }

      // CRITICAL: Strictly guard non-AP and non-PC members only
      if (user.role === UserRole.AP || user.role === UserRole.PC) {
        this.logger.warn(
          `Skipping user ${user.fullName} (${user.phoneNumber}): Role is ${user.role}.`,
        );
        continue;
      }

      const transferRecords: SeedTransfer[] = [];
      let finalDestTownId: Types.ObjectId | null = null;
      let originTownCode = plan.initialTownCode || '—';

      for (const step of plan.transfers) {
        const fromId = resolvedTownMap.get(step.fromTownCode);
        const toId = resolvedTownMap.get(step.toTownCode);

        if (!fromId || !toId) {
          this.logger.warn(
            `Unknown town code '${step.fromTownCode}' or '${step.toTownCode}'. Skipping transfer step.`,
          );
          continue;
        }

        transferRecords.push({
          memberId: user._id,
          fromTownId: fromId,
          toTownId: toId,
          transferredAt: new Date(step.transferredAt),
          transferredBy: step.transferredBy,
          reason: step.reason,
        });

        finalDestTownId = toId;
      }

      if (!transferRecords.length || !finalDestTownId) continue;

      user.homeTownId = finalDestTownId;
      await user.save();
      await this.replaceTransfers(user._id, transferRecords);

      processedUserIds.add(user._id.toString());

      const lastTransfer = transferRecords[transferRecords.length - 1];
      const firstTransfer = transferRecords[0];
      originTownCode =
        idToCodeMap.get(firstTransfer.fromTownId.toString()) ||
        plan.initialTownCode ||
        '—';
      const destTownCode =
        idToCodeMap.get(lastTransfer.toTownId.toString()) || '—';

      summaries.push({
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
        role: user.role,
        originTownCode,
        currentTownCode: destTownCode,
        totalTransfers: transferRecords.length,
        lastReason: lastTransfer.reason || 'Regional community relocation',
        transferredBy: lastTransfer.transferredBy,
      });

      this.logger.log(
        `📍 Seeded ${transferRecords.length} transfer(s) for ${user.fullName}: [${originTownCode} ➔ ${destTownCode}]`,
      );
    }

    // 3. Fallback / dynamic transfer initiation if target count not reached
    if (summaries.length < targetCount) {
      const remainingCount = targetCount - summaries.length;
      this.logger.log(
        `Initiating dynamic transfers for ${remainingCount} additional non-AP/non-PC members...`,
      );

      const candidateMembers = await this.userModel
        .find({
          _id: {
            $nin: Array.from(processedUserIds).map(
              (id) => new Types.ObjectId(id),
            ),
          },
          role: UserRole.MEMBER,
        })
        .limit(remainingCount)
        .exec();

      const townCodes = Array.from(resolvedTownMap.keys());

      for (let i = 0; i < candidateMembers.length; i++) {
        const member = candidateMembers[i];
        const currentTownId = member.homeTownId?.toString();
        const currentCode =
          idToCodeMap.get(currentTownId || '') || townCodes[0];

        // Pick a different destination town
        const otherCodes = townCodes.filter((c) => c !== currentCode);
        const destCode = otherCodes[i % otherCodes.length];
        const destId = resolvedTownMap.get(destCode);

        if (!destId) continue;

        const reason =
          SAMPLE_TRANSFER_REASONS[i % SAMPLE_TRANSFER_REASONS.length];
        const initiator =
          SAMPLE_TRANSFER_INITIATORS[i % SAMPLE_TRANSFER_INITIATORS.length];

        // Past timestamp (staggered across late 2025 - early 2026)
        const daysAgo = 15 + ((i * 17) % 180);
        const transferredAt = new Date(
          Date.now() - daysAgo * 24 * 60 * 60 * 1000,
        );

        const transferRecord: SeedTransfer = {
          memberId: member._id,
          fromTownId: member.homeTownId,
          toTownId: destId,
          transferredAt,
          transferredBy: initiator,
          reason,
        };

        member.homeTownId = destId;
        await member.save();
        await this.replaceTransfers(member._id, [transferRecord]);

        processedUserIds.add(member._id.toString());

        summaries.push({
          fullName: member.fullName,
          phoneNumber: member.phoneNumber,
          role: member.role,
          originTownCode: currentCode,
          currentTownCode: destCode,
          totalTransfers: 1,
          lastReason: reason,
          transferredBy: initiator,
        });

        this.logger.log(
          `📍 Dynamically initiated transfer for ${member.fullName}: [${currentCode} ➔ ${destCode}]`,
        );
      }
    }

    const totalTransfersCount = summaries.reduce(
      (sum, s) => sum + s.totalTransfers,
      0,
    );

    return {
      transferredMembersCount: summaries.length,
      totalTransfersCount,
      summaries,
    };
  }

  private async replaceTransfers(
    memberId: Types.ObjectId,
    records: SeedTransfer[],
  ): Promise<void> {
    await this.transferModel.deleteMany({ memberId }).exec();
    await this.transferModel.insertMany(records);
  }

  /** Puts every member back in their first town and clears their transfers. */
  private async resetTransfers(): Promise<void> {
    const members = await this.userModel
      .find({ role: UserRole.MEMBER }, '_id')
      .exec();
    const memberIds = members.map(({ _id }) => _id);
    const origins = await this.transferModel
      .aggregate<{ _id: Types.ObjectId; townId: Types.ObjectId }>([
        { $match: { memberId: { $in: memberIds } } },
        { $sort: { transferredAt: 1 } },
        { $group: { _id: '$memberId', townId: { $first: '$fromTownId' } } },
      ])
      .exec();
    for (const { _id, townId } of origins) {
      await this.userModel.updateOne({ _id }, { homeTownId: townId }).exec();
    }
    await this.transferModel
      .deleteMany({ memberId: { $in: memberIds } })
      .exec();
  }

  /**
   * Helper to fetch all towns and build town code -> ObjectId map.
   */
  async buildTownMap(): Promise<Map<string, Types.ObjectId>> {
    const towns = await this.townModel.find().exec();
    const map = new Map<string, Types.ObjectId>();
    for (const town of towns) {
      map.set(town.code, town._id as Types.ObjectId);
    }
    return map;
  }
}
