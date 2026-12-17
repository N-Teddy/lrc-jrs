import { UserRole } from '@jrs/shared';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document, Schema as MongooseSchema, type Types } from 'mongoose';
import { normalizeName } from '../../core/utils/normalize-name.util';
import { BaseDocument, baseSchemaOptions } from '../base.schema';

export type UserDocument = User & Document;

import { AccountStatus, IntakeStatus } from '../../shared/enums';

export { AccountStatus, IntakeStatus } from '../../shared/enums';

@Schema({ _id: false })
class UserAccountInfo {
  @Prop({
    type: String,
    required: true,
    enum: AccountStatus,
    default: AccountStatus.PENDING_ACTIVATION,
  })
  status: AccountStatus;

  @Prop({ type: Boolean, default: true })
  hasAppAccess: boolean;

  @Prop({ type: [String], default: [] })
  allowedReadTownIds: string[];

  @Prop({ type: String })
  invitedBy?: string;

  @Prop({ type: Date })
  invitedAt?: Date;
}

/**
 * A person: profile, role, town, access rights and intake status. Passwords,
 * push devices and transfers have collections of their own.
 *
 * Other modules may read users. Only the users module changes them.
 */
@Schema(baseSchemaOptions)
export class User extends BaseDocument {
  @Prop({ type: String, required: true, trim: true })
  fullName: string;

  /** `fullName` without accents or capitals, for search. Kept by a hook. */
  @Prop({ type: String, index: true })
  searchName?: string;

  @Prop({ required: true, unique: true, trim: true, index: true })
  phoneNumber: string;

  @Prop({
    unique: true,
    sparse: true,
    trim: true,
    lowercase: true,
    index: true,
  })
  email?: string;

  @Prop({ type: String, trim: true })
  avatarUrl?: string;

  @Prop({ type: String, enum: ['MALE', 'FEMALE'], required: false })
  gender?: 'MALE' | 'FEMALE';

  @Prop({ type: Boolean, default: false })
  isWhatsappVerified?: boolean;

  @Prop({ type: String })
  integrationDate?: string;

  /** The password itself is in `UserCredential`. */
  @Prop({ type: Boolean, default: false })
  isTemporaryPassword: boolean;

  @Prop({ type: Boolean, default: false, index: true })
  isAnonymized: boolean;

  @Prop({ type: Date })
  lastLogoutAt?: Date;

  @Prop({ required: true })
  dateOfBirth: string;

  @Prop({ type: Boolean, default: true })
  isJr: boolean;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Town',
    required: true,
    index: true,
  })
  homeTownId: Types.ObjectId;

  @Prop({
    type: String,
    required: true,
    enum: UserRole,
    default: UserRole.MEMBER,
    index: true,
  })
  role: UserRole;

  @Prop({ type: UserAccountInfo, default: () => ({}) })
  account: UserAccountInfo;

  @Prop({
    type: String,
    enum: IntakeStatus,
    default: IntakeStatus.APPROVED,
    index: true,
  })
  intakeStatus: IntakeStatus;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'RegistrationLink',
    index: true,
  })
  registrationLinkId?: Types.ObjectId;

  @Prop({ type: String, trim: true })
  intakeNote?: string;

  @Prop({ type: Date })
  intakeRejectedAt?: Date;

  @Prop({ type: String, enum: ['fr', 'en'], default: 'fr' })
  preferredLanguage: 'fr' | 'en';
}

export const UserSchema = SchemaFactory.createForClass(User);

// Every create and save keeps the searchable name in step with the name.
UserSchema.pre('validate', function () {
  if (this.isModified('fullName') || this.searchName === undefined) {
    this.searchName = normalizeName(this.fullName ?? '');
  }
});

// Indexes
UserSchema.index({ homeTownId: 1, role: 1 });
UserSchema.index({ 'account.hasAppAccess': 1 });
