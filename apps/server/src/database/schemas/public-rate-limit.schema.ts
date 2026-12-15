import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document } from 'mongoose';

export type PublicRateLimitDocument = PublicRateLimitRecord & Document;

@Schema({ collection: 'public_rate_limits', versionKey: false })
export class PublicRateLimitRecord {
  @Prop({ type: String, required: true })
  _id: string;

  @Prop({ type: Number, required: true })
  count: number;

  @Prop({ type: Date, required: true })
  expiresAt: Date;
}

export const PublicRateLimitSchema = SchemaFactory.createForClass(
  PublicRateLimitRecord,
);

PublicRateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
