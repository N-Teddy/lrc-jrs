import type { IDriveFolderOption } from '@jrs/client-core';
import type { IActivity } from '@jrs/shared';
import {
  FileDoc,
  FilePdf,
  FileText,
  Folder,
  FolderOpen,
} from '@phosphor-icons/react';
import type React from 'react';
import type { SelectOption } from '../../../../components';

export function getFileIcon(filename: string): React.ReactNode {
  const ext = filename.split('.').pop()?.toLowerCase();
  if (ext === 'pdf') return <FilePdf size={24} className="text-error" />;
  if (ext === 'doc' || ext === 'docx')
    return <FileDoc size={24} className="text-[#1565c0]" />;
  return <FileText size={24} className="text-outline" />;
}

export function buildReportFolderOptions(
  driveFolders: IDriveFolderOption[] | undefined,
): SelectOption[] {
  if (!driveFolders || driveFolders.length === 0) {
    return [{ value: '', label: 'Default JRs Root Folder' }];
  }

  const folderById = new Map<string, IDriveFolderOption>();
  for (const f of driveFolders) {
    folderById.set(f.id, f);
  }

  const childrenByParent = new Map<string, IDriveFolderOption[]>();
  const roots: IDriveFolderOption[] = [];

  for (const f of driveFolders) {
    if (f.parentId && folderById.has(f.parentId) && f.parentId !== f.id) {
      const list = childrenByParent.get(f.parentId) || [];
      list.push(f);
      childrenByParent.set(f.parentId, list);
    } else {
      roots.push(f);
    }
  }

  interface ITreeItem extends IDriveFolderOption {
    level: number;
    children: ITreeItem[];
  }

  const buildTree = (item: IDriveFolderOption, level: number): ITreeItem => {
    const childItems = childrenByParent.get(item.id) || [];
    return {
      ...item,
      level,
      children: childItems.map((c) => buildTree(c, level + 1)),
    };
  };

  const tree = roots.map((r) => buildTree(r, 0));

  const flatten = (items: ITreeItem[]): ITreeItem[] => {
    const result: ITreeItem[] = [];
    for (const it of items) {
      result.push(it);
      if (it.children?.length) {
        result.push(...flatten(it.children));
      }
    }
    return result;
  };

  const flat = flatten(tree);
  const rootId = driveFolders[0]?.id || '';

  return flat.map((node) => {
    const isRoot =
      node.id === 'root' ||
      node.id === 'mock-root' ||
      node.id === rootId ||
      node.level === 0;

    return {
      value: node.id,
      label: isRoot ? 'Default JRs Root Folder' : node.name,
      selectedLabel: isRoot
        ? 'Default JRs Root Folder'
        : node.path || node.name,
      description: isRoot ? 'Top-level root directory' : undefined,
      level: node.level,
      icon: isRoot ? FolderOpen : Folder,
    };
  });
}

// Smart folder pre-selection based on activity properties
export function pickDefaultReportFolderId(
  driveFolders: IDriveFolderOption[] | undefined,
  activity: IActivity,
): string | undefined {
  if (!driveFolders || driveFolders.length === 0) return undefined;

  const year = new Date(activity.startDate).getFullYear().toString();
  const titleLower = activity.title.toLowerCase();

  const isReunion =
    titleLower.includes('reunion') ||
    titleLower.includes('réunion') ||
    titleLower.includes('monthly');
  const isConference =
    titleLower.includes('conference') || titleLower.includes('conférence');

  let matched = driveFolders.find(
    (f) =>
      isReunion && f.path.includes('Rapport Reunions') && f.path.includes(year),
  );

  if (!matched && isConference) {
    matched = driveFolders.find(
      (f) => f.path.includes('Conference') && f.path.includes(year),
    );
  }

  if (!matched) {
    matched = driveFolders.find((f) => f.path.includes(year));
  }

  return matched ? matched.id : driveFolders[0].id;
}
