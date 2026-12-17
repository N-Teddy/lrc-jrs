import { ErrorCode, type IAuthUser, UserRole } from '@jrs/shared';
import { Inject, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';
import { canAccessTown } from '../../../core/access/town-access.policy';
import { ForbiddenAppException } from '../../../core/exceptions/app.exception';
import {
  VaultFolder,
  type VaultFolderDocument,
} from '../../../database/schemas';
import {
  DOCUMENT_STORAGE,
  type DocumentStorageProvider,
} from '../../media/media-storage.interface';
import type { IDriveFolderItem } from '../../media/providers/google-drive/google-drive.types';

export type OwnedDriveFolder = IDriveFolderItem & { townId?: string };

/**
 * Says which town a Drive folder belongs to. A subfolder belongs to the town
 * of its parent. Folders made by an AP, or directly in Google Drive, belong to
 * nobody: every PC may add to them, only an AP may rename or delete them.
 */
@Injectable()
export class DriveFolderOwnershipService {
  constructor(
    @InjectModel(VaultFolder.name)
    private readonly records: Model<VaultFolderDocument>,
    @Inject(DOCUMENT_STORAGE)
    private readonly storage: DocumentStorageProvider,
  ) {}

  async list(): Promise<OwnedDriveFolder[]> {
    const folders = await this.storage.listFolders();
    const records = await this.records
      .find()
      .select('folderId townId')
      .lean()
      .exec();
    return withFolderTowns(folders, records);
  }

  /** Refuses uploads and new folders inside another town's folder. */
  async assertCanAddTo(
    user: IAuthUser,
    folderId: string | undefined,
  ): Promise<void> {
    if (user.role === UserRole.AP || !folderId) return;
    this.assertOpenTo(user, await this.townOf(folderId));
  }

  assertOpenTo(user: IAuthUser, folderTownId: string | undefined): void {
    if (folderTownId && !canAccessTown(user, folderTownId, 'write')) {
      throw new ForbiddenAppException(ErrorCode.DRIVE_FOLDER_OTHER_TOWN);
    }
  }

  async townOf(folderId: string): Promise<string | undefined> {
    return (await this.list()).find(({ id }) => id === folderId)?.townId;
  }

  async record(folderId: string, townId: string, user: IAuthUser) {
    await this.records.create({
      folderId,
      townId: new Types.ObjectId(townId),
      createdBy: new Types.ObjectId(user.id),
    });
  }

  async forget(folderIds: string[]): Promise<void> {
    await this.records.deleteMany({ folderId: { $in: folderIds } }).exec();
  }
}

/** Each folder with the town that owns it: its own record, or its parent's. */
export function withFolderTowns(
  folders: IDriveFolderItem[],
  records: ReadonlyArray<{ folderId: string; townId: { toString(): string } }>,
): OwnedDriveFolder[] {
  const recorded = new Map(
    records.map(({ folderId, townId }) => [folderId, townId.toString()]),
  );
  const parents = new Map(folders.map(({ id, parentId }) => [id, parentId]));
  const ownerOf = (folderId: string): string | undefined => {
    const visited = new Set<string>();
    let current: string | undefined = folderId;
    while (current && !visited.has(current)) {
      const townId = recorded.get(current);
      if (townId) return townId;
      visited.add(current);
      current = parents.get(current);
    }
    return undefined;
  };
  return folders.map((folder) => ({ ...folder, townId: ownerOf(folder.id) }));
}

/** The folder itself and everything below it. */
export function folderWithDescendants(
  folders: OwnedDriveFolder[],
  folderId: string,
): string[] {
  const ids = new Set([folderId]);
  // A Set visits the values added while looping, so this walks down the tree.
  for (const current of ids) {
    for (const folder of folders) {
      if (folder.parentId === current) ids.add(folder.id);
    }
  }
  return [...ids];
}
