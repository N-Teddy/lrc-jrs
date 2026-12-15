import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document, Schema as MongooseSchema, type Types } from 'mongoose';
import { BaseDocument, baseSchemaOptions } from '../base.schema';

export type PasswordResetTokenDocument = PasswordResetToken & Document;

@Schema(baseSchemaOptions)
export class PasswordResetToken extends BaseDocument {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  userId: Types.ObjectId;

  @Prop({ required: true })
  codeHash: string; // bcrypt hash of 6-digit OTP

  @Prop({ required: true, default: 0 })
  attempts: number;

  @Prop({ required: true })
  expiresAt: Date;

  @Prop({ index: true })
  resetTokenHash?: string; // SHA-256 digest of the high-entropy reset token

  @Prop({ type: Date })
  resetTokenExpiresAt?: Date;

  @Prop({ type: Boolean, default: false })
  used: boolean;
}

export const PasswordResetTokenSchema =
  SchemaFactory.createForClass(PasswordResetToken);

// Auto-expire documents after expiration
PasswordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });
