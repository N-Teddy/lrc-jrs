import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document } from 'mongoose';
import { BaseDocument, baseSchemaOptions } from '../base.schema';

export type TownDocument = Town & Document;

@Schema(baseSchemaOptions)
export class Town extends BaseDocument {
  @Prop({ type: String, required: true, trim: true, unique: true })
  name: string;

  @Prop({
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    unique: true,
    index: true,
  })
  code: string;

  /** Grows with each PC appointment, so that two at once can't both pass. */
  @Prop({ type: Number, select: false })
  pcAppointments?: number;
}

export const TownSchema = SchemaFactory.createForClass(Town);
