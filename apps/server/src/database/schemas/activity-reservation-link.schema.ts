import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document, Schema as MongooseSchema, Types } from 'mongoose';
import { BaseDocument, baseSchemaOptions } from '../base.schema';

export type ActivityReservationLinkDocument = ActivityReservationLink &
  Document;

@Schema(baseSchemaOptions)
export class ActivityReservationLink extends BaseDocument {
  @Prop({ type: String, required: true, unique: true, index: true, trim: true })
  token: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Activity',
    required: true,
    index: true,
  })
  activityId: Types.ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Town',
    required: true,
    index: true,
  })
  townId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  createdBy: Types.ObjectId;

  @Prop({ type: Date, required: true, index: true })
  expiresAt: Date;

  @Prop({ type: Boolean, default: true, index: true })
  isActive: boolean;
}

export const ActivityReservationLinkSchema = SchemaFactory.createForClass(
  ActivityReservationLink,
);
ActivityReservationLinkSchema.index(
  { activityId: 1, townId: 1 },
  { unique: true },
);
