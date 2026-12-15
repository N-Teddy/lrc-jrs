import {
  type IDriveFileVaultItem,
  type IDriveFolderOption,
  useAllActivitiesQuery,
  useAuth,
  useDriveFilesQuery,
  useDriveFoldersQuery,
  useTownContext,
  useTranslation,
} from '@jrs/client-core';
import type { IActivity } from '@jrs/shared';
import { Folder, FolderOpen } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import type { SelectOption } from '../../../components';
import {
  DriveSortBy,
  FileTypeFilter,
  TableGridViewMode,
  ViewMode,
} from '../../../constants/enums';
import { matchesSearch, useFilterState } from '../../../shared/filtering';
import {
  flattenFolderTree,
  type IFolderTreeNode,
} from '../utils/drive-explorer.utils';
import {
  canAddToDriveFolder,
  canManageDriveItem,
} from '../utils/drive-permissions.utils';

export function useDriveExplorerData() {
  const { t } = useTranslation(['drive', 'common']);
  const { activeTown } = useTownContext();
  const { user } = useAuth();

  // Selected folder ('ALL' = entire vault, or folder ID)
  const [selectedFolderId, setSelectedFolderId] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<DriveSortBy>(DriveSortBy.DateDesc);
  const {
    search: searchTerm,
    setSearch: setSearchTerm,
    filters: { fileTypeFilter, includeSubfolders },
    setFilter,
    viewMode,
    setViewMode,
  } = useFilterState<
    { fileTypeFilter: FileTypeFilter; includeSubfolders: boolean },
    TableGridViewMode
  >({
    filters: { fileTypeFilter: FileTypeFilter.All, includeSubfolders: false },
    viewMode: ViewMode.Grid,
  });
  const setFileTypeFilter = (v: FileTypeFilter) =>
    setFilter('fileTypeFilter', v);
  const setIncludeSubfolders = (v: boolean) =>
    setFilter('includeSubfolders', v);

  // Queries (fetch all vault files once to enable fast, flicker-free tree navigation)
  const {
    data: folders = [],
    isLoading: isFoldersLoading,
    isError: isFoldersError,
    refetch: refetchFolders,
  } = useDriveFoldersQuery();

  const {
    data: driveVaultFiles = [],
    isLoading: isDriveFilesLoading,
    isError: isDriveFilesError,
    refetch: refetchDriveFiles,
  } = useDriveFilesQuery();

  const { data: activitiesResponse } = useAllActivitiesQuery({
    townId: activeTown?.id,
  });

  const activities: IActivity[] = useMemo(() => {
    return activitiesResponse?.items || [];
  }, [activitiesResponse]);

  // Combine live Drive API files with database activity reports
  const allReports: IDriveFileVaultItem[] = useMemo(() => {
    const list: IDriveFileVaultItem[] = [...driveVaultFiles];
    const existingFileIds = new Set(list.map((f) => f.fileId));

    for (const act of activities) {
      const actReports = act.reports || [];
      if (actReports.length > 0) {
        for (const rep of actReports) {
          if (!existingFileIds.has(rep.fileId)) {
            list.push({
              fileId: rep.fileId,
              filename: rep.filename,
              webViewLink: rep.webViewLink,
              fileSize: rep.fileSize,
              uploadedAt: rep.uploadedAt,
              folderId: rep.folderId,
              activityId: act.id,
              activityTitle: act.title,
              activityDate: act.startDate,
              uploadedByName: rep.uploadedByName,
              summary: rep.summary,
              townId: act.hostTownId,
            });
            existingFileIds.add(rep.fileId);
          }
        }
      } else if (
        act.report?.fileId &&
        !existingFileIds.has(act.report.fileId)
      ) {
        list.push({
          fileId: act.report.fileId,
          filename: act.report.filename,
          webViewLink: act.report.webViewLink,
          fileSize: act.report.fileSize,
          uploadedAt: act.report.uploadedAt,
          folderId: act.report.folderId,
          activityId: act.id,
          activityTitle: act.title,
          activityDate: act.startDate,
          uploadedByName: act.report.uploadedByName,
          summary: act.report.summary,
          townId: act.hostTownId,
        });
        existingFileIds.add(act.report.fileId);
      }
    }

    return list;
  }, [driveVaultFiles, activities]);

  // Folder lookup maps
  const folderMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of folders) {
      map.set(f.id, f.name);
    }
    return map;
  }, [folders]);

  const folderDetailMap = useMemo(() => {
    const map = new Map<string, IDriveFolderOption>();
    for (const f of folders) {
      map.set(f.id, f);
    }
    return map;
  }, [folders]);

  // Build recursive tree and descendant folder lookup
  const { treeRoots, allFolderDescendantsMap } = useMemo(() => {
    const childrenMap = new Map<string, IDriveFolderOption[]>();
    const rootNodes: IDriveFolderOption[] = [];

    const rootFolderId = folders[0]?.id;

    for (const f of folders) {
      if (
        !f.parentId ||
        f.parentId === 'root' ||
        f.parentId === 'mock-root' ||
        f.id === rootFolderId
      ) {
        rootNodes.push(f);
      } else {
        const list = childrenMap.get(f.parentId) || [];
        list.push(f);
        childrenMap.set(f.parentId, list);
      }
    }

    const buildTree = (
      node: IDriveFolderOption,
      level = 0,
    ): IFolderTreeNode => {
      const directChildren = childrenMap.get(node.id) || [];
      return {
        ...node,
        level,
        children: directChildren.map((child) => buildTree(child, level + 1)),
      };
    };

    const tree = rootNodes.map((r) => buildTree(r, 0));

    // Map each folder ID to all its recursive descendant folder IDs
    const descendantsMap = new Map<string, Set<string>>();
    const getDescendants = (node: IFolderTreeNode): Set<string> => {
      const set = new Set<string>();
      if (node.children?.length) {
        for (const c of node.children) {
          set.add(c.id);
          const childDesc = getDescendants(c);
          for (const d of childDesc) {
            set.add(d);
          }
        }
      }
      descendantsMap.set(node.id, set);
      return set;
    };

    for (const r of tree) {
      getDescendants(r);
    }

    return { treeRoots: tree, allFolderDescendantsMap: descendantsMap };
  }, [folders]);

  // Options for Create Folder Modal (Parent Folder in tree hierarchy order)
  const parentFolderOptions: SelectOption[] = useMemo(() => {
    const flatTree = flattenFolderTree(treeRoots);
    const rootId = folders[0]?.id || '';

    return flatTree.map((node) => {
      const isRoot =
        node.id === 'root' ||
        node.id === 'mock-root' ||
        node.id === rootId ||
        node.level === 0;

      return {
        value: isRoot ? '' : node.id,
        label: isRoot ? 'JRS (Root)' : node.name,
        selectedLabel: isRoot ? 'JRS (Root)' : node.path || node.name,
        description: isRoot ? 'Top-level root directory' : undefined,
        level: node.level,
        disabled: !canAddToDriveFolder(user, node),
        icon: isRoot ? FolderOpen : Folder,
      };
    });
  }, [treeRoots, folders, user]);

  // Options for Upload Files Modal (Destination Folder in tree hierarchy order)
  const uploadFolderOptions: SelectOption[] = useMemo(() => {
    const flatTree = flattenFolderTree(treeRoots);
    const rootId = folders[0]?.id || '';

    return flatTree.map((node) => {
      const isRoot =
        node.id === 'root' ||
        node.id === 'mock-root' ||
        node.id === rootId ||
        node.level === 0;

      return {
        value: isRoot ? '' : node.id,
        label: isRoot ? 'Default JRS Root Folder' : node.name,
        selectedLabel: isRoot
          ? 'Default JRS Root Folder'
          : node.path || node.name,
        description: isRoot ? 'Base vault directory' : undefined,
        level: node.level,
        disabled: !canAddToDriveFolder(user, node),
        icon: isRoot ? FolderOpen : Folder,
      };
    });
  }, [treeRoots, folders, user]);

  const canManage = (item: { townId?: string }) =>
    canManageDriveItem(user, item);
  const canAddTo = (folder: IDriveFolderOption | undefined) =>
    canAddToDriveFolder(user, folder);
  const canAddHere = canAddTo(folderDetailMap.get(selectedFolderId));

  // Identify the root vault folder (mock-root, root, or folders[0])
  const rootFolder = useMemo(() => {
    return (
      folders.find(
        (f) =>
          !f.parentId ||
          f.parentId === 'root' ||
          f.parentId === 'mock-root' ||
          f.id === 'mock-root' ||
          f.id === 'root',
      ) || folders[0]
    );
  }, [folders]);

  // Direct subfolders of the currently selected folder
  const directSubfolders: IDriveFolderOption[] = useMemo(() => {
    if (
      selectedFolderId === 'ALL' ||
      (rootFolder && selectedFolderId === rootFolder.id)
    ) {
      return folders.filter((f) => {
        if (rootFolder && f.id === rootFolder.id) return false;
        return (
          !f.parentId ||
          f.parentId === 'root' ||
          f.parentId === 'mock-root' ||
          (rootFolder && f.parentId === rootFolder.id)
        );
      });
    }
    return folders.filter((f) => f.parentId === selectedFolderId);
  }, [selectedFolderId, folders, rootFolder]);

  // Count documents in each folder (direct or descendant)
  const folderCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const report of allReports) {
      if (report.folderId) {
        counts.set(report.folderId, (counts.get(report.folderId) || 0) + 1);
      }
    }
    return counts;
  }, [allReports]);

  // Calculate total documents inside a folder AND its descendant child folders
  const getAggregatedDocumentCount = (folderId: string): number => {
    const directCount = folderCounts.get(folderId) || 0;
    const descendants = allFolderDescendantsMap.get(folderId);
    if (!descendants) return directCount;
    let total = directCount;
    for (const descId of descendants) {
      total += folderCounts.get(descId) || 0;
    }
    return total;
  };

  // Determine allowed folder IDs for selected filter
  const targetFolderIds = useMemo(() => {
    if (
      selectedFolderId === 'ALL' ||
      (rootFolder && selectedFolderId === rootFolder.id)
    ) {
      return null;
    }
    if (searchTerm.trim() || includeSubfolders) {
      const set = new Set<string>([selectedFolderId]);
      const descendants = allFolderDescendantsMap.get(selectedFolderId);
      if (descendants) {
        for (const d of descendants) {
          set.add(d);
        }
      }
      return set;
    }
    return new Set<string>([selectedFolderId]);
  }, [
    selectedFolderId,
    rootFolder,
    allFolderDescendantsMap,
    searchTerm,
    includeSubfolders,
  ]);

  // Breadcrumb Trail for selected folder
  const breadcrumbTrail = useMemo(() => {
    if (
      selectedFolderId === 'ALL' ||
      (rootFolder && selectedFolderId === rootFolder.id)
    ) {
      return [{ id: 'ALL', name: t('drive:documentVault', 'Drive Vault') }];
    }
    const trail: { id: string; name: string }[] = [];
    let currId: string | undefined = selectedFolderId;
    const visited = new Set<string>();

    while (
      currId &&
      currId !== 'root' &&
      currId !== 'mock-root' &&
      currId !== rootFolder?.id &&
      !visited.has(currId)
    ) {
      visited.add(currId);
      const f = folderDetailMap.get(currId);
      if (f) {
        trail.unshift({ id: f.id, name: f.name });
        currId = f.parentId;
      } else {
        break;
      }
    }
    trail.unshift({
      id: 'ALL',
      name: t('drive:documentVault', 'Drive Vault'),
    });
    return trail;
  }, [selectedFolderId, folderDetailMap, rootFolder, t]);

  // Filtered and sorted reports
  const filteredReports = useMemo(() => {
    let result = allReports.filter((rep) => {
      // 1. Target Folder & Descendants Filter
      if (targetFolderIds) {
        if (!rep.folderId || !targetFolderIds.has(rep.folderId)) {
          return false;
        }
      }

      // 2. Search Filter
      if (searchTerm.trim()) {
        const matchesName = matchesSearch(rep.filename, searchTerm);
        const matchesSummary = matchesSearch(rep.summary, searchTerm);
        const matchesActivity = matchesSearch(rep.activityTitle, searchTerm);
        const matchesUploader = matchesSearch(rep.uploadedByName, searchTerm);
        if (
          !matchesName &&
          !matchesSummary &&
          !matchesActivity &&
          !matchesUploader
        ) {
          return false;
        }
      }

      // 3. File Type Filter
      if (fileTypeFilter !== FileTypeFilter.All) {
        const lower = rep.filename.toLowerCase();
        if (fileTypeFilter === FileTypeFilter.Pdf && !lower.endsWith('.pdf'))
          return false;
        if (
          fileTypeFilter === FileTypeFilter.Doc &&
          !lower.endsWith('.doc') &&
          !lower.endsWith('.docx')
        )
          return false;
        if (
          fileTypeFilter === FileTypeFilter.Sheet &&
          !lower.endsWith('.xls') &&
          !lower.endsWith('.xlsx') &&
          !lower.endsWith('.csv')
        )
          return false;
        if (
          fileTypeFilter === FileTypeFilter.Image &&
          !lower.endsWith('.jpg') &&
          !lower.endsWith('.jpeg') &&
          !lower.endsWith('.png') &&
          !lower.endsWith('.webp')
        )
          return false;
      }

      return true;
    });

    // 4. Sort
    result = [...result].sort((a, b) => {
      if (sortBy === DriveSortBy.DateDesc) {
        const bTime = b.uploadedAt ? new Date(b.uploadedAt).getTime() : 0;
        const aTime = a.uploadedAt ? new Date(a.uploadedAt).getTime() : 0;
        return bTime - aTime;
      }
      if (sortBy === DriveSortBy.DateAsc) {
        const aTime = a.uploadedAt ? new Date(a.uploadedAt).getTime() : 0;
        const bTime = b.uploadedAt ? new Date(b.uploadedAt).getTime() : 0;
        return aTime - bTime;
      }
      if (sortBy === DriveSortBy.NameAsc) {
        return a.filename.localeCompare(b.filename);
      }
      if (sortBy === DriveSortBy.SizeDesc) {
        return (b.fileSize || 0) - (a.fileSize || 0);
      }
      return 0;
    });

    return result;
  }, [allReports, targetFolderIds, searchTerm, fileTypeFilter, sortBy]);

  // Overall statistics
  const totalSizeBytes = useMemo(() => {
    return allReports.reduce((acc, curr) => acc + (curr.fileSize || 0), 0);
  }, [allReports]);

  const currentFolderSizeBytes = useMemo(() => {
    return filteredReports.reduce((acc, curr) => acc + (curr.fileSize || 0), 0);
  }, [filteredReports]);

  return {
    t,
    activeTown,
    canManage,
    canAddTo,
    canAddHere,
    selectedFolderId,
    setSelectedFolderId,
    searchTerm,
    setSearchTerm,
    fileTypeFilter,
    setFileTypeFilter,
    sortBy,
    setSortBy,
    viewMode,
    setViewMode,
    includeSubfolders,
    setIncludeSubfolders,
    folders,
    isFoldersLoading,
    isFoldersError,
    refetchFolders,
    driveVaultFiles,
    isDriveFilesLoading,
    isDriveFilesError,
    refetchDriveFiles,
    allReports,
    folderMap,
    folderDetailMap,
    treeRoots,
    allFolderDescendantsMap,
    parentFolderOptions,
    uploadFolderOptions,
    rootFolder,
    directSubfolders,
    getAggregatedDocumentCount,
    targetFolderIds,
    breadcrumbTrail,
    filteredReports,
    totalSizeBytes,
    currentFolderSizeBytes,
  };
}

export type DriveExplorerData = ReturnType<typeof useDriveExplorerData>;
