import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document, Schema as MongooseSchema, Types } from 'mongoose';
import { BaseDocument, baseSchemaOptions } from '../base.schema';

export type ActivityReservationDocument = ActivityReservation & Document;

@Schema({ _id: false })
export class ActivityReservationEntry {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User' })
  memberId?: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  fullName: string;

  @Prop({
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    index: true,
  })
  normalizedName: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Town' })
  townId?: Types.ObjectId;

  @Prop({ type: Date, default: Date.now })
  reservedAt: Date;
}

export const ActivityReservationEntrySchema = SchemaFactory.createForClass(
  ActivityReservationEntry,
);

@Schema(baseSchemaOptions)
export class ActivityReservation extends BaseDocument {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Activity',
    required: true,
    unique: true,
    index: true,
  })
  activityId: Types.ObjectId;

  @Prop({ type: [ActivityReservationEntrySchema], default: [] })
  reservations: ActivityReservationEntry[];
}

export const ActivityReservationSchema =
  SchemaFactory.createForClass(ActivityReservation);
