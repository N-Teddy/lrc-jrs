import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document, Schema as MongooseSchema, type Types } from 'mongoose';
import { BaseDocument, baseSchemaOptions } from '../base.schema';

export type UserCredentialDocument = UserCredential & Document;

/** The one valid password of a user. Kept apart so that it's only read to sign in. */
@Schema(baseSchemaOptions)
export class UserCredential extends BaseDocument {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true })
  passwordHash: string;

  /** Set only for a temporary password. */
  @Prop({ type: Date })
  expiresAt?: Date;
}

export const UserCredentialSchema =
  SchemaFactory.createForClass(UserCredential);
