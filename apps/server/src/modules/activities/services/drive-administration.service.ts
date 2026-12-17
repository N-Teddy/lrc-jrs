import {
  ErrorCode,
  type IAuthUser,
  operationResult,
  SuccessCode,
  UserRole,
} from '@jrs/shared';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import {
  assertTownAccess,
  canAccessTown,
} from '../../../core/access/town-access.policy';
import {
  BadRequestAppException,
  ForbiddenAppException,
  NotFoundAppException,
} from '../../../core/exceptions/app.exception';
import {
  Activity,
  type ActivityDocument,
  VaultFile,
  type VaultFileDocument,
} from '../../../database/schemas';
import {
  DOCUMENT_STORAGE,
  type DocumentStorageProvider,
} from '../../media/media-storage.interface';
import type {
  IDriveFileItem,
  IDriveFileResult,
} from '../../media/providers/google-drive/google-drive.types';
import { validateReportUpload } from '../../media/upload-validation.util';
import { AppEvent } from '../../notifications/events/app.events';
import { ActivityHelper } from '../helpers/activity.helper';
import { safeDriveFilename } from '../helpers/drive-filename.util';
import {
  DriveFolderOwnershipService,
  folderWithDescendants,
} from './drive-folder-ownership.service';

/** What the app knows about a file, beyond what Google Drive stores. */
export interface DriveFileDetails {
  activityId?: string;
  activityTitle?: string;
  activityDate?: string;
  uploadedByName?: string;
  summary?: string;
  townId?: string;
}

/** A file just uploaded from the Drive page. */
type UploadedVaultFile = IDriveFileResult &
  Pick<IDriveFileItem, 'uploadedAt' | 'folderId' | 'fileSize'> &
  Pick<DriveFileDetails, 'uploadedByName' | 'townId'>;

/** A Drive file belongs to an activity report, or was uploaded on its own. */
type DriveFileOwner =
  | { kind: 'activity'; activity: ActivityDocument; townId: string }
  | { kind: 'vault'; townId: string };

@Injectable()
export class DriveAdministrationService {
  private readonly logger = new Logger(DriveAdministrationService.name);

  constructor(
    @InjectModel(Activity.name)
    private readonly activities: Model<ActivityDocument>,
    @InjectModel(VaultFile.name)
    private readonly vaultFiles: Model<VaultFileDocument>,
    private readonly activityHelper: ActivityHelper,
    @Inject(DOCUMENT_STORAGE)
    private readonly storage: DocumentStorageProvider,
    private readonly folderOwnership: DriveFolderOwnershipService,
    private readonly events: EventEmitter2,
  ) {}

  /**
   * Folders of the user's town, and the shared folders no town owns. Another
   * town's folders are an AP's business only.
   */
  async getFolders(user: IAuthUser) {
    if (!this.storage.isConfigured()) return [];
    try {
      const folders = await this.folderOwnership.list();
      return folders.filter(
        ({ townId }) => !townId || seesTownFiles(user, townId),
      );
    } catch (error) {
      this.logger.warn(
        `Drive folder listing unavailable: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  }

  async getFileStream(fileId: string, user: IAuthUser) {
    if (!this.storage.isConfigured()) return null;
    const owner = await this.findOwner(fileId);
    if (!owner) {
      // Files uploaded before owners were recorded: only an AP may open them.
      // An unknown ID is not found either way.
      const file =
        user.role === UserRole.AP
          ? await this.storage.getFileStream(fileId).catch(() => null)
          : null;
      if (!file) throw new NotFoundAppException(ErrorCode.NOT_FOUND);
      return file;
    }
    if (owner.kind === 'activity') {
      // A report opens for whoever may read its activity.
      const { townIds } = this.activityHelper.eventTowns(owner.activity);
      if (!townIds.some((townId) => canAccessTown(user, townId, 'read'))) {
        throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
      }
    } else if (!seesTownFiles(user, owner.townId)) {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }
    return this.storage.getFileStream(fileId);
  }

  private async findOwner(fileId: string): Promise<DriveFileOwner | null> {
    const activity = await this.activities
      .findOne({ isDeleted: false, 'reports.fileId': fileId })
      .select('reports hostTownId townId includedTownIds title')
      .exec();
    if (activity) {
      const { hostTownId } = this.activityHelper.eventTowns(activity);
      return { kind: 'activity', activity, townId: hostTownId };
    }
    const vaultFile = await this.vaultFiles
      .findOne({ fileId })
      .select('townId')
      .lean()
      .exec();
    return vaultFile
      ? { kind: 'vault', townId: vaultFile.townId.toString() }
      : null;
  }

  /** An AP sees every file; anyone else only the files of their own town. */
  async getFiles(user: IAuthUser) {
    let driveFiles: IDriveFileItem[] = [];
    if (this.storage.isConfigured()) {
      try {
        driveFiles = await this.storage.listFiles();
      } catch (error) {
        this.logger.warn(
          `Drive file listing unavailable: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    const activities = await this.activities
      .find({
        isDeleted: false,
        'reports.0': { $exists: true },
      })
      .select('title startDate hostTownId townId reports')
      .lean()
      .exec();
    const metadata = new Map<string, DriveFileDetails>();
    const reportByFileId = new Map<string, Activity['reports'][number]>();

    for (const activity of activities) {
      for (const report of activity.reports ?? []) {
        if (!report.fileId) continue;
        reportByFileId.set(report.fileId, report);
        metadata.set(report.fileId, {
          activityId: activity._id.toString(),
          activityTitle: activity.title,
          activityDate: activity.startDate.toISOString(),
          uploadedByName: report.uploadedByName,
          summary: report.summary,
          townId: this.activityHelper.eventTowns(activity).hostTownId,
        });
      }
    }

    const vaultFiles = await this.vaultFiles
      .find({ fileId: { $in: driveFiles.map((file) => file.fileId) } })
      .select('fileId uploadedByName townId')
      .lean()
      .exec();
    for (const { fileId, uploadedByName, townId } of vaultFiles) {
      metadata.set(fileId, { uploadedByName, townId: townId.toString() });
    }

    const result: Array<IDriveFileItem & DriveFileDetails> = driveFiles.map(
      (file) => ({ ...file, ...metadata.get(file.fileId) }),
    );
    const driveFileIds = new Set(driveFiles.map((file) => file.fileId));
    for (const [fileId, details] of metadata) {
      if (driveFileIds.has(fileId)) continue;
      const report = reportByFileId.get(fileId);
      if (!report) continue;
      result.push({
        fileId,
        filename: report.filename,
        webViewLink: report.webViewLink,
        fileSize: report.fileSize,
        folderId: report.folderId,
        uploadedAt: report.uploadedAt
          ? new Date(report.uploadedAt).toISOString()
          : undefined,
        ...details,
      });
    }
    return result.filter((file) => seesTownFiles(user, file.townId));
  }

  private assertDriveConfigured(): void {
    if (!this.storage.isConfigured()) {
      throw new BadRequestAppException(ErrorCode.DRIVE_NOT_CONFIGURED);
    }
  }

  async uploadFiles(
    files: Express.Multer.File[],
    folderId: string | undefined,
    user: IAuthUser,
  ) {
    this.assertDriveConfigured();
    if (!files?.length) {
      throw new BadRequestAppException(ErrorCode.ACTIVITY_FILES_REQUIRED);
    }
    for (const file of files) validateReportUpload(file.buffer, file.mimetype);
    const targetFolderId = folderId?.trim() || undefined;
    await this.folderOwnership.assertCanAddTo(user, targetFolderId);
    // A file belongs to the town of its folder. In a shared folder, or with no
    // folder, it belongs to the uploader's town.
    const townId =
      (targetFolderId
        ? await this.folderOwnership.townOf(targetFolderId)
        : undefined) ?? String(user.homeTownId);
    const uploaded: UploadedVaultFile[] = [];
    const failed: { index: number; filename: string; message: string }[] = [];
    for (const [index, file] of files.entries()) {
      try {
        uploaded.push(
          await this.uploadVaultFile(file, targetFolderId, townId, user),
        );
      } catch (error) {
        this.logger.error(
          `Drive upload failed: ${error instanceof Error ? error.message : String(error)}`,
        );
        failed.push({
          index,
          filename: file.originalname,
          message: 'Upload failed',
        });
      }
    }
    if (!uploaded.length) {
      throw new BadRequestAppException(ErrorCode.DRIVE_UPLOAD_FAILED);
    }
    return operationResult(
      { uploaded, failed },
      SuccessCode.DRIVE_FILE_UPLOADED,
    );
  }

  /** Uploads one file and records its owner. Without an owner nobody can open it. */
  private async uploadVaultFile(
    file: Express.Multer.File,
    folderId: string | undefined,
    townId: string,
    user: IAuthUser,
  ): Promise<UploadedVaultFile> {
    const stored = await this.storage.uploadFile({
      filename: safeDriveFilename(file.originalname),
      mimeType: file.mimetype,
      content: file.buffer,
      folderId,
    });
    try {
      await this.vaultFiles.create({
        fileId: stored.fileId,
        filename: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        folderId,
        townId: new Types.ObjectId(townId),
        uploadedBy: new Types.ObjectId(user.id),
        uploadedByName: user.fullName,
      });
    } catch (error) {
      await this.storage.deleteFile(stored.fileId).catch(() => {
        this.logger.error(`Could not remove orphan file ${stored.fileId}`);
      });
      throw error;
    }
    return {
      ...stored,
      filename: file.originalname,
      uploadedByName: user.fullName,
      uploadedAt: new Date().toISOString(),
      folderId,
      fileSize: file.size,
      townId,
    };
  }

  async deleteFile(fileId: string, user: IAuthUser) {
    this.assertDriveConfigured();
    const owner = await this.findOwner(fileId);
    if (!owner) {
      // Files uploaded before owners were recorded: only an AP may remove them.
      if (user.role !== UserRole.AP) {
        throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
      }
      const deleted = await this.storage.deleteFile(fileId).catch(() => false);
      if (!deleted) throw new NotFoundAppException(ErrorCode.NOT_FOUND);
      return operationResult(
        { success: true, fileId },
        SuccessCode.DRIVE_FILE_DELETED,
      );
    }
    assertTownAccess(user, owner.townId, 'write');

    if (owner.kind === 'activity') {
      const { activity } = owner;
      activity.reports = (activity.reports ?? []).filter(
        (report) => report.fileId !== fileId,
      );
      await activity.save();
      await this.storage.deleteFile(fileId);
      this.events.emit(
        AppEvent.REPORT_DELETED,
        this.activityHelper.event(activity, user),
      );
    } else {
      // Drive first: if it fails, the record stays and the delete can be retried.
      await this.storage.deleteFile(fileId);
      await this.vaultFiles.deleteOne({ fileId }).exec();
    }
    return operationResult(
      { success: true, fileId },
      SuccessCode.DRIVE_FILE_DELETED,
    );
  }

  async createFolder(
    name: string,
    parentId: string | undefined,
    user: IAuthUser,
  ) {
    this.assertDriveConfigured();
    if (!name?.trim())
      throw new BadRequestAppException(ErrorCode.ACTIVITY_FOLDER_NAME_EMPTY);
    let townId = parentId
      ? await this.folderOwnership.townOf(parentId)
      : undefined;
    this.folderOwnership.assertOpenTo(user, townId);
    const folder = await this.storage.createFolder(name.trim(), parentId);
    if (!townId && user.role === UserRole.PC) {
      townId = String(user.homeTownId);
      try {
        await this.folderOwnership.record(folder.id, townId, user);
      } catch (error) {
        await this.storage.deleteFolder(folder.id).catch(() => {
          this.logger.error(`Could not remove orphan folder ${folder.id}`);
        });
        throw error;
      }
    }
    return operationResult(
      { ...folder, townId },
      SuccessCode.DRIVE_FOLDER_CREATED,
    );
  }

  async renameFolder(folderId: string, name: string, user: IAuthUser) {
    this.assertDriveConfigured();
    if (!name?.trim())
      throw new BadRequestAppException(ErrorCode.ACTIVITY_FOLDER_NAME_EMPTY);
    const townId = await this.folderOwnership.townOf(folderId);
    assertTownAccess(user, townId, 'write');
    const folder = await this.storage.renameFolder(folderId, name.trim());
    return operationResult(
      { ...folder, townId },
      SuccessCode.DRIVE_FOLDER_RENAMED,
    );
  }

  async deleteFolder(folderId: string, user: IAuthUser) {
    this.assertDriveConfigured();
    if (folderId === 'root') {
      throw new ForbiddenAppException(ErrorCode.FORBIDDEN);
    }
    const folders = await this.folderOwnership.list();
    const owner = folders.find(({ id }) => id === folderId)?.townId;
    assertTownAccess(user, owner, 'write');

    const folderIds = folderWithDescendants(folders, folderId);
    if (user.role !== UserRole.AP) {
      const towns = [
        ...folders
          .filter(({ id }) => folderIds.includes(id))
          .map(({ townId }) => townId),
        ...(await this.fileTowns(folderId)),
      ];
      if (towns.some((town) => town && !canAccessTown(user, town, 'write'))) {
        throw new ForbiddenAppException(
          ErrorCode.DRIVE_FOLDER_HAS_OTHER_TOWN_FILES,
        );
      }
    }

    const result = await this.storage.deleteFolder(folderId);
    await this.vaultFiles.deleteMany({ folderId: { $in: folderIds } }).exec();
    await this.folderOwnership.forget(folderIds);
    return operationResult(result, SuccessCode.DRIVE_FOLDER_DELETED);
  }

  /** Towns that own a file in this folder or below it. */
  private async fileTowns(folderId: string): Promise<string[]> {
    const files = await this.storage.listFiles(folderId);
    const fileIds = files.map(({ fileId }) => fileId);
    const activities = await this.activities
      .find({ isDeleted: false, 'reports.fileId': { $in: fileIds } })
      .select('hostTownId townId includedTownIds')
      .exec();
    const vaultFiles = await this.vaultFiles
      .find({ fileId: { $in: fileIds } })
      .select('townId')
      .lean()
      .exec();
    return [
      ...activities.map(
        (activity) => this.activityHelper.eventTowns(activity).hostTownId,
      ),
      ...vaultFiles.map(({ townId }) => townId.toString()),
    ];
  }
}

/** Drive files are kept per town: an AP sees them all, anyone else their own town's. */
function seesTownFiles(user: IAuthUser, townId: string | undefined): boolean {
  if (user.role === UserRole.AP) return true;
  return Boolean(townId) && townId === String(user.homeTownId);
}
