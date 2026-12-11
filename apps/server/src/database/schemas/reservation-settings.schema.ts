import { ActivityType } from '@jrs/shared';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document } from 'mongoose';
import { BaseDocument, baseSchemaOptions } from '../base.schema';

export type ReservationSettingsDocument = ReservationSettings & Document;

@Schema(baseSchemaOptions)
export class ReservationSettings extends BaseDocument {
  @Prop({ type: [String], enum: Object.values(ActivityType), default: [] })
  activityTypes: ActivityType[];
}

export const ReservationSettingsSchema =
  SchemaFactory.createForClass(ReservationSettings);
