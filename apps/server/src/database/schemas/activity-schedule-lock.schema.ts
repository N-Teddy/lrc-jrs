import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { Document, Types } from 'mongoose';

export type ActivityScheduleLockDocument = ActivityScheduleLock & Document;

/**
 * One per town, keyed by the town's ID. Scheduling an activity changes the
 * locks of its towns first, so two activities planned at the same moment in
 * the same town wait for each other and can't both pass the overlap check.
 */
@Schema({ timestamps: false, versionKey: false })
export class ActivityScheduleLock {
  _id: Types.ObjectId;

  @Prop({ type: Number, default: 0 })
  version: number;
}

export const ActivityScheduleLockSchema =
  SchemaFactory.createForClass(ActivityScheduleLock);
