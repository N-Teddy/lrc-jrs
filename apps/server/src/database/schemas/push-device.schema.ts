import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document, Schema as MongooseSchema, type Types } from 'mongoose';
import { BaseDocument, baseSchemaOptions } from '../base.schema';

export type PushDeviceDocument = PushDevice & Document;

/** A phone or computer that receives push notifications for one user. */
@Schema(baseSchemaOptions)
export class PushDevice extends BaseDocument {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true, unique: true })
  token: string;

  @Prop({ type: String, required: true, enum: ['ios', 'android', 'desktop'] })
  platform: 'ios' | 'android' | 'desktop';

  @Prop({ type: String })
  deviceName?: string;
}

export const PushDeviceSchema = SchemaFactory.createForClass(PushDevice);
