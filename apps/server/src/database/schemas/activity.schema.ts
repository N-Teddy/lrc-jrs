import { ActivityType, type IActivityChangeLog } from '@jrs/shared';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document, Schema as MongooseSchema, Types } from 'mongoose';
import { BaseDocument, baseSchemaOptions } from '../base.schema';

export type ActivityDocument = Activity & Document;

/** The fields a change touched; the old and the new values have one shape. */
export type ActivityChangeValues = IActivityChangeLog['newValues'];

@Schema({ _id: false })
class ActivityChangeLog {
  @Prop({
    type: String,
    required: true,
    enum: [
      'RESCHEDULED',
      'LOCATION_CHANGED',
      'STATUS_CHANGED',
      'CANCELLED',
      'REOPENED',
      'ATTENDANCE_LOCK_OVERRIDE',
      'TYPE_CHANGED',
      'PARTICIPANTS_CHANGED',
      'DETAILS_CHANGED',
      'UPDATED',
    ],
  })
  changeType: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  changedBy: Types.ObjectId;

  @Prop({ type: String, required: true })
  changedByName: string;

  @Prop({ type: Date, default: Date.now })
  changedAt: Date;

  @Prop({ type: Object, default: {} })
  previousValues: ActivityChangeValues;

  @Prop({ type: Object, default: {} })
  newValues: ActivityChangeValues;

  @Prop({ type: String })
  reason?: string;
}

const ActivityChangeLogSchema = SchemaFactory.createForClass(ActivityChangeLog);

@Schema({ _id: false })
class ActivityReport {
  @Prop({ type: String, required: true })
  fileId: string;

  @Prop({ type: String, required: true })
  filename: string;

  @Prop({ type: String })
  webViewLink?: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  uploadedBy: Types.ObjectId;

  @Prop({ type: String })
  uploadedByName?: string;

  @Prop({ type: Date, default: Date.now })
  uploadedAt: Date;

  @Prop({ type: String })
  summary?: string;

  @Prop({ type: String })
  folderId?: string;

  @Prop({ type: Number })
  fileSize?: number;

  @Prop({ type: String })
  uploadId?: string;
}

const ActivityReportSchema = SchemaFactory.createForClass(ActivityReport);

@Schema(baseSchemaOptions)
export class Activity extends BaseDocument {
  @Prop({ type: String, required: true, trim: true })
  title: string;

  @Prop({
    type: String,
    required: true,
    enum: Object.values(ActivityType),
    index: true,
  })
  activityType: ActivityType;

  @Prop({ type: Date, required: true, index: true })
  startDate: Date;

  @Prop({ type: Date, required: true })
  endDate: Date;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Town',
    required: true,
    index: true,
  })
  townId: Types.ObjectId;

  @Prop({ type: String, trim: true })
  locationVenue?: string;

  @Prop({ type: String, trim: true })
  notes?: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Town',
    required: true,
    index: true,
  })
  hostTownId: Types.ObjectId;

  @Prop({
    type: [{ type: MongooseSchema.Types.ObjectId, ref: 'Town' }],
    default: [],
    index: true,
  })
  includedTownIds: Types.ObjectId[];

  /** The only stored state; see `activityStatus` for the rest. */
  @Prop({ type: Boolean, default: false })
  isCancelled: boolean;

  @Prop({ type: [ActivityChangeLogSchema], default: [] })
  changeHistory: ActivityChangeLog[];

  @Prop({ type: Boolean, default: false, index: true })
  isAttendanceLocked: boolean;

  @Prop({ type: Number, default: 0 })
  attendanceVersion: number;

  /**
   * Raised by every change of the activity itself. An edit made from an older
   * version is refused, so it can't undo someone else's.
   */
  @Prop({ type: Number, default: 0 })
  editVersion: number;

  /** Raised by every reservation; see `ReservationService.reserve`. */
  @Prop({ type: Number, default: 0 })
  reservationVersion: number;

  @Prop({ type: Date })
  attendanceLockedAt?: Date;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User' })
  attendanceLockedBy?: Types.ObjectId;

  @Prop({ type: String })
  attendanceLockedByName?: string;

  @Prop({ type: String, trim: true })
  attendanceLockReason?: string;

  @Prop({ type: [ActivityReportSchema], default: [] })
  reports: ActivityReport[];

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  createdBy: Types.ObjectId;

  @Prop({ type: Boolean, default: false, index: true })
  isDeleted: boolean;

  @Prop({ type: Date, index: true })
  deletedAt?: Date;
}

export const ActivitySchema = SchemaFactory.createForClass(Activity);

// Compound indexes for performant monthly, reminder, and report queries per town
ActivitySchema.index({ hostTownId: 1, startDate: 1, isDeleted: 1 });
ActivitySchema.index({ townId: 1, startDate: 1, isDeleted: 1 });
ActivitySchema.index({ includedTownIds: 1, startDate: 1, isDeleted: 1 });
ActivitySchema.index({ isDeleted: 1, isCancelled: 1, startDate: 1 });
ActivitySchema.index({ isDeleted: 1, endDate: 1, 'reports.fileId': 1 });
ActivitySchema.index({ isDeleted: 1, deletedAt: 1 });
