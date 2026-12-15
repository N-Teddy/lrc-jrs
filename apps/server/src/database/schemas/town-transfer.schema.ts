import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document, Schema as MongooseSchema, type Types } from 'mongoose';
import { BaseDocument, baseSchemaOptions } from '../base.schema';

export type TownTransferDocument = TownTransfer & Document;

/** One move of one member from a town to another. Never changed afterwards. */
@Schema(baseSchemaOptions)
export class TownTransfer extends BaseDocument {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  memberId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Town', required: true })
  fromTownId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Town', required: true })
  toTownId: Types.ObjectId;

  @Prop({ type: Date, required: true, default: () => new Date() })
  transferredAt: Date;

  /** Name of the leader at that moment. */
  @Prop({ type: String, required: true })
  transferredBy: string;

  @Prop({ type: String })
  reason?: string;
}

export const TownTransferSchema = SchemaFactory.createForClass(TownTransfer);

TownTransferSchema.index({ memberId: 1, transferredAt: 1 });
TownTransferSchema.index({ fromTownId: 1, transferredAt: -1 });
TownTransferSchema.index({ toTownId: 1, transferredAt: -1 });
TownTransferSchema.index({ transferredAt: -1 });
