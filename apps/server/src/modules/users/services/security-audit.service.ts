import type { IAuthUser } from '@jrs/shared';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import {
  type SecurityAuditDocument,
  SecurityAuditRecord,
} from '../../../database/schemas';

export interface SecurityAuditInput {
  actor: IAuthUser;
  targetId: string;
  action: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  ipAddress?: string;
}

@Injectable()
export class SecurityAuditService {
  constructor(
    @InjectModel(SecurityAuditRecord.name)
    private readonly auditModel: Model<SecurityAuditDocument>,
  ) {}

  async append(input: SecurityAuditInput): Promise<void> {
    await this.auditModel.create({
      actorId: new Types.ObjectId(input.actor.id),
      targetId: new Types.ObjectId(input.targetId),
      action: input.action,
      before: input.before,
      after: input.after,
      ipAddress: input.ipAddress,
    });
  }

  async list(options: {
    targetId?: string;
    action?: string;
    page?: number;
    limit?: number;
  }) {
    if (options.targetId && !Types.ObjectId.isValid(options.targetId)) {
      return {
        entries: [],
        total: 0,
        page: Math.max(1, options.page ?? 1),
        limit: Math.min(100, Math.max(1, options.limit ?? 50)),
      };
    }
    const filter: Record<string, unknown> = {};
    if (options.targetId && Types.ObjectId.isValid(options.targetId)) {
      filter.targetId = new Types.ObjectId(options.targetId);
    }
    if (options.action) filter.action = options.action;
    const page = Math.max(1, options.page ?? 1);
    const limit = Math.min(100, Math.max(1, options.limit ?? 50));
    const [entries, total] = await Promise.all([
      this.auditModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
        .exec(),
      this.auditModel.countDocuments(filter).exec(),
    ]);
    return { entries, total, page, limit };
  }
}
