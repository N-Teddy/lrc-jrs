import { DateUtil, UserRole } from '@jrs/shared';
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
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
  type SeedTransferStep,
} from '../data/transfers.data';

export interface TransferredMemberSummary {
  fullName: string;
  phoneNumber: string;
  originTownCode: string;
  currentTownCode: string;
  totalTransfers: number;
  lastReason: string;
  transferredBy: string;
}

export function printTransfers(summaries: TransferredMemberSummary[]): void {
  if (!summaries.length) return;
  console.log('\nTown transfers:\n');
  console.table(
    summaries.map((summary) => ({
      Name: summary.fullName,
      Phone: summary.phoneNumber,
      From: summary.originTownCode,
      'Now in': summary.currentTownCode,
      Transfers: summary.totalTransfers,
      By: summary.transferredBy,
      Reason:
        summary.lastReason.length > 55
          ? `${summary.lastReason.slice(0, 52)}...`
          : summary.lastReason,
    })),
  );
}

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
   * Moves the members of the seed plans, then others until `targetCount` is
   * reached. Only members move: an AP or a PC stays in their town.
   */
  async seed(
    townMap?: Map<string, Types.ObjectId>,
    { clean, targetCount = 13 }: { clean?: boolean; targetCount?: number } = {},
  ): Promise<TransferredMemberSummary[]> {
    const towns = townMap ?? (await this.buildTownMap());
    if (clean) await this.resetTransfers();

    const moved: Types.ObjectId[] = [];
    const summaries: TransferredMemberSummary[] = [];
    const move = async (member: UserDocument, steps: SeedTransferStep[]) => {
      const summary = await this.moveMember(member, steps, towns);
      if (!summary) return;
      moved.push(member._id);
      summaries.push(summary);
    };

    for (const { identifier, transfers } of [
      ...SEED_NAMED_MEMBER_TRANSFERS,
      ...SEED_UNNAMED_MEMBER_TRANSFERS,
    ]) {
      const member = await this.findMember(identifier);
      if (member) await move(member, transfers);
    }

    if (summaries.length < targetCount) {
      const others = await this.userModel
        .find({ _id: { $nin: moved }, role: UserRole.MEMBER })
        .limit(targetCount - summaries.length)
        .exec();
      for (const [index, member] of others.entries()) {
        const step = this.sampleStep(index, member, towns);
        if (step) await move(member, [step]);
      }
    }
    return summaries;
  }

  private findMember({
    phoneNumber,
    email,
  }: SeedMemberTransferPlan['identifier']): Promise<UserDocument | null> {
    const contacts = [
      ...(phoneNumber
        ? [{ phoneNumber: PhoneSanitizer.toInternationalDigits(phoneNumber) }]
        : []),
      ...(email ? [{ email: email.toLowerCase().trim() }] : []),
    ];
    return this.userModel
      .findOne({ role: UserRole.MEMBER, $or: contacts })
      .exec();
  }

  /** A made-up move, 15 days to 6 months ago, out of the member's town. */
  private sampleStep(
    index: number,
    member: UserDocument,
    towns: Map<string, Types.ObjectId>,
  ): SeedTransferStep | undefined {
    const from = [...towns].find(([, id]) => id.equals(member.homeTownId));
    if (!from) return undefined;
    const [fromTownCode] = from;
    const others = [...towns.keys()].filter((code) => code !== fromTownCode);
    if (!others.length) return undefined;
    return {
      fromTownCode,
      toTownCode: others[index % others.length],
      transferredAt: DateUtil.addDays(
        DateUtil.now(),
        -(15 + ((index * 17) % 180)),
      ).toISOString(),
      transferredBy:
        SAMPLE_TRANSFER_INITIATORS[index % SAMPLE_TRANSFER_INITIATORS.length],
      reason: SAMPLE_TRANSFER_REASONS[index % SAMPLE_TRANSFER_REASONS.length],
    };
  }

  /** Replaces the member's transfers and puts them in the last town. */
  private async moveMember(
    member: UserDocument,
    steps: SeedTransferStep[],
    towns: Map<string, Types.ObjectId>,
  ): Promise<TransferredMemberSummary | undefined> {
    const records = steps.flatMap((step) => {
      const fromTownId = towns.get(step.fromTownCode);
      const toTownId = towns.get(step.toTownCode);
      if (!fromTownId || !toTownId) {
        this.logger.warn(
          `Unknown town in ${step.fromTownCode} to ${step.toTownCode}. Skipped.`,
        );
        return [];
      }
      return { step, fromTownId, toTownId };
    });
    const first = records.at(0);
    const last = records.at(-1);
    if (!first || !last) return undefined;

    member.homeTownId = last.toTownId;
    await member.save();
    await this.transferModel.deleteMany({ memberId: member._id }).exec();
    await this.transferModel.insertMany(
      records.map(({ step, fromTownId, toTownId }) => ({
        memberId: member._id,
        fromTownId,
        toTownId,
        transferredAt: new Date(step.transferredAt),
        transferredBy: step.transferredBy,
        reason: step.reason,
      })),
    );
    return {
      fullName: member.fullName,
      phoneNumber: member.phoneNumber,
      originTownCode: first.step.fromTownCode,
      currentTownCode: last.step.toTownCode,
      totalTransfers: records.length,
      lastReason: last.step.reason,
      transferredBy: last.step.transferredBy,
    };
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

  private async buildTownMap(): Promise<Map<string, Types.ObjectId>> {
    const towns = await this.townModel.find().exec();
    return new Map(towns.map(({ code, _id }) => [code, _id]));
  }
}
