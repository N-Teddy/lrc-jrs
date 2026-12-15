import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type Document, Schema as MongooseSchema, Types } from 'mongoose';
import { BaseDocument, baseSchemaOptions } from '../base.schema';

export type VaultFolderDocument = VaultFolder & Document;

/** A Drive folder that belongs to one town. Folders without a record are shared. */
@Schema(baseSchemaOptions)
export class VaultFolder extends BaseDocument {
  @Prop({ type: String, required: true, unique: true, index: true })
  folderId: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Town', required: true })
  townId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  createdBy: Types.ObjectId;
}

export const VaultFolderSchema = SchemaFactory.createForClass(VaultFolder);
