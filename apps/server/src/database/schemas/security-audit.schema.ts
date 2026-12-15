import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document, Schema as MongooseSchema, Types } from 'mongoose';

export type SecurityAuditDocument = SecurityAuditRecord & Document;

@Schema({
  timestamps: { createdAt: true, updatedAt: false },
  versionKey: false,
})
export class SecurityAuditRecord {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  actorId: Types.ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  targetId: Types.ObjectId;

  @Prop({ type: String, required: true, index: true })
  action: string;

  @Prop({ type: Object, required: true })
  before: Record<string, unknown>;

  @Prop({ type: Object, required: true })
  after: Record<string, unknown>;

  @Prop({ type: String })
  ipAddress?: string;

  createdAt: Date;
}

export const SecurityAuditSchema =
  SchemaFactory.createForClass(SecurityAuditRecord);

SecurityAuditSchema.index({ targetId: 1, createdAt: -1 });
SecurityAuditSchema.index({ actorId: 1, createdAt: -1 });
