import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document, Schema as MongooseSchema, Types } from 'mongoose';
import { BaseDocument, baseSchemaOptions } from '../base.schema';

export type ReservationDocument = Reservation & Document;

/** One person who said they will come to an activity. */
@Schema(baseSchemaOptions)
export class Reservation extends BaseDocument {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Activity',
    required: true,
  })
  activityId: Types.ObjectId;

  @Prop({ type: String, required: true, trim: true })
  fullName: string;

  /** The name without accents or capitals: the same person reserves once. */
  @Prop({ type: String, required: true })
  normalizedName: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Town' })
  townId?: Types.ObjectId;

  /** Only on old reservations, from when people could pick a member. */
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User' })
  memberId?: Types.ObjectId;

  @Prop({ type: Date, required: true })
  reservedAt: Date;
}

export const ReservationSchema = SchemaFactory.createForClass(Reservation);
ReservationSchema.index({ activityId: 1, normalizedName: 1 }, { unique: true });
