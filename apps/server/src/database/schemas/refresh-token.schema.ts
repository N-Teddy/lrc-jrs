import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document, Schema as MongooseSchema, type Types } from 'mongoose';
import { BaseDocument, baseSchemaOptions } from '../base.schema';

export type RefreshTokenDocument = RefreshToken & Document;

@Schema(baseSchemaOptions)
export class RefreshToken extends BaseDocument {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  userId: Types.ObjectId;

  @Prop({ required: true, unique: true, index: true })
  tokenHash: string; // SHA-256 hash of random 64-char refresh token

  @Prop({ required: true })
  expiresAt: Date;

  @Prop({ type: Boolean, default: false, index: true })
  isRevoked: boolean;

  /**
   * Shared by every token of one sign-in on one device, and written into its
   * access tokens, so that device alone can be signed out.
   */
  @Prop({ type: String, index: true })
  sessionId?: string;

  /** Set when that device signed out: its access tokens stop working. */
  @Prop({ type: Date })
  sessionEndedAt?: Date;

  @Prop({ type: String })
  replacedByTokenHash?: string;

  @Prop({ type: Date })
  rotatedAt?: Date;

  @Prop({ type: String })
  userAgent?: string;

  @Prop({ type: String })
  ipAddress?: string;
}

export const RefreshTokenSchema = SchemaFactory.createForClass(RefreshToken);

// Auto-expire documents after expiration
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
