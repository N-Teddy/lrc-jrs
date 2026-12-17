import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document, Schema as MongooseSchema, Types } from 'mongoose';
import { BaseDocument, baseSchemaOptions } from '../base.schema';

export type VaultFileDocument = VaultFile & Document;

/** A file uploaded from the Drive page, which no activity report owns. */
@Schema(baseSchemaOptions)
export class VaultFile extends BaseDocument {
  @Prop({ type: String, required: true, unique: true, index: true })
  fileId: string;

  @Prop({ type: String, required: true, trim: true })
  filename: string;

  @Prop({ type: String, required: true })
  mimeType: string;

  @Prop({ type: Number })
  fileSize?: number;

  @Prop({ type: String, index: true })
  folderId?: string;

  /**
   * Town of the folder it was put in, or of the uploader when that folder
   * belongs to no town. Decides who may see the file.
   */
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Town', required: true })
  townId: Types.ObjectId;

  /** Missing on files recorded after the fact (backfill-vault-files). */
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User' })
  uploadedBy?: Types.ObjectId;

  @Prop({ type: String })
  uploadedByName?: string;
}

export const VaultFileSchema = SchemaFactory.createForClass(VaultFile);
