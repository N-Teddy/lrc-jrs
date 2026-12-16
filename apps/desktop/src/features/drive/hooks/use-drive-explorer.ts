import {
  type IDriveFileVaultItem,
  type IDriveFolderOption,
  useAuth,
  useDriveFilesQuery,
  useDriveFoldersQuery,
} from '@jrs/client-core';
import { useMemo, useState } from 'react';
import {
  DriveSortBy,
  type TableGridViewMode,
  ViewMode,
} from '../../../constants/enums';
import { type FileKind, getFileKind } from '../../../shared/files';
import { matchesSearch, useFilterState } from '../../../shared/filtering';
import {
  canAddToDriveFolder,
  canManageDriveItem,
} from '../utils/drive-permissions.utils';
import { createFolderTree } from '../utils/folder-tree';

export type DriveDialog =
  | { type: 'upload'; files?: File[] }
  | { type: 'create-folder'; parentId?: string }
  | { type: 'rename-folder'; folder: IDriveFolderOption }
  | { type: 'delete-folder'; folder: IDriveFolderOption }
  | { type: 'preview-file'; file: IDriveFileVaultItem }
  | { type: 'delete-file'; file: IDriveFileVaultItem };

const uploadTime = (file: IDriveFileVaultItem) =>
  file.uploadedAt ? Date.parse(file.uploadedAt) : 0;

const COMPARE: Record<
  DriveSortBy,
  (a: IDriveFileVaultItem, b: IDriveFileVaultItem) => number
> = {
  [DriveSortBy.DateDesc]: (a, b) => uploadTime(b) - uploadTime(a),
  [DriveSortBy.DateAsc]: (a, b) => uploadTime(a) - uploadTime(b),
  [DriveSortBy.NameAsc]: (a, b) => a.filename.localeCompare(b.filename),
  [DriveSortBy.SizeDesc]: (a, b) => (b.fileSize ?? 0) - (a.fileSize ?? 0),
};

export function useDriveExplorer() {
  const { user } = useAuth();
  const [selectedFolderId, selectFolder] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState(DriveSortBy.DateDesc);
  const [dialog, openDialog] = useState<DriveDialog | null>(null);
  const {
    search,
    setSearch,
    filters: { fileKind, includeSubfolders },
    setFilter,
    viewMode,
    setViewMode,
  } = useFilterState<
    { fileKind: 'ALL' | FileKind; includeSubfolders: boolean },
    TableGridViewMode
  >({
    filters: { fileKind: 'ALL', includeSubfolders: false },
    viewMode: ViewMode.Grid,
  });

  const foldersQuery = useDriveFoldersQuery();
  const filesQuery = useDriveFilesQuery();
  const { data: folders } = foldersQuery;
  const { data: files } = filesQuery;

  const tree = useMemo(() => createFolderTree(folders ?? []), [folders]);
  /** Undefined while the whole vault is shown. */
  const selectedFolder = selectedFolderId
    ? tree.byId.get(selectedFolderId)
    : undefined;

  const visibleFiles = useMemo(() => {
    const text = search.trim();
    const folderIds = selectedFolder && [
      selectedFolder.id,
      ...(text || includeSubfolders
        ? tree.descendantIdsOf(selectedFolder.id)
        : []),
    ];
    return (files ?? [])
      .filter(
        (file) =>
          (!folderIds ||
            (file.folderId && folderIds.includes(file.folderId))) &&
          (fileKind === 'ALL' ||
            getFileKind(file.filename, file.mimeType) === fileKind) &&
          (!text ||
            [
              file.filename,
              file.summary,
              file.activityTitle,
              file.uploadedByName,
            ].some((value) => matchesSearch(value, text))),
      )
      .sort(COMPARE[sortBy]);
  }, [
    files,
    tree,
    selectedFolder,
    search,
    includeSubfolders,
    fileKind,
    sortBy,
  ]);

  const countFilesIn = (folder: IDriveFolderOption) => {
    const ids = [folder.id, ...tree.descendantIdsOf(folder.id)];
    return (files ?? []).filter(
      (file) => file.folderId && ids.includes(file.folderId),
    ).length;
  };

  return {
    canManage: (item: { townId?: string }) => canManageDriveItem(user, item),
    canAddTo: (folder: IDriveFolderOption) => canAddToDriveFolder(user, folder),
    canAddHere: canAddToDriveFolder(user, selectedFolder),
    tree,
    folderCount: folders?.length ?? 0,
    selectedFolder,
    selectFolder,
    subfolders: tree.childrenOf(selectedFolder?.id ?? null),
    countFilesIn,
    allFiles: files ?? [],
    visibleFiles,
    search,
    setSearch,
    fileKind,
    setFileKind: (kind: 'ALL' | FileKind) => setFilter('fileKind', kind),
    includeSubfolders,
    setIncludeSubfolders: (include: boolean) =>
      setFilter('includeSubfolders', include),
    sortBy,
    setSortBy,
    viewMode,
    setViewMode,
    isFoldersLoading: foldersQuery.isLoading,
    isFilesLoading: filesQuery.isLoading,
    isError: foldersQuery.isError || filesQuery.isError,
    isRefreshing: foldersQuery.isRefetching || filesQuery.isRefetching,
    refresh: () => {
      void foldersQuery.refetch();
      void filesQuery.refetch();
    },
    dialog,
    openDialog,
    closeDialog: () => openDialog(null),
  };
}

export type DriveExplorerState = ReturnType<typeof useDriveExplorer>;
