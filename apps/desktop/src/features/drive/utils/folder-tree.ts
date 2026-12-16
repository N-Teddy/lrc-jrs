import type { IDriveFolderOption, TFunction } from '@jrs/client-core';
import { Folder, FolderOpen } from '@phosphor-icons/react';
import type { SelectOption } from '../../../components';

/** The vault's folders. A folder without a known parent is shown directly in the vault. */
export function createFolderTree(folders: IDriveFolderOption[]) {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const root = folders.find((folder) => !folder.parentId);
  const childrenByParent = new Map<string | null, IDriveFolderOption[]>();

  /** Null when the folder sits directly in the vault. */
  const parentOf = (folder: IDriveFolderOption): IDriveFolderOption | null =>
    folder.parentId && folder.parentId !== root?.id
      ? (byId.get(folder.parentId) ?? null)
      : null;

  for (const folder of folders) {
    if (folder === root) continue;
    const parentId = parentOf(folder)?.id ?? null;
    const siblings = childrenByParent.get(parentId);
    if (siblings) siblings.push(folder);
    else childrenByParent.set(parentId, [folder]);
  }

  const childrenOf = (id: string | null) => childrenByParent.get(id) ?? [];
  const descendantIdsOf = (id: string): string[] =>
    childrenOf(id).flatMap((child) => [child.id, ...descendantIdsOf(child.id)]);
  const pathTo = (folder: IDriveFolderOption): IDriveFolderOption[] => {
    const parent = parentOf(folder);
    return parent ? [...pathTo(parent), folder] : [folder];
  };

  return { root, byId, parentOf, childrenOf, descendantIdsOf, pathTo };
}

export type FolderTree = ReturnType<typeof createFolderTree>;

/** The vault first, then each folder right above its subfolders. */
export function folderSelectOptions(
  tree: FolderTree,
  t: TFunction,
  canChoose: (folder: IDriveFolderOption) => boolean,
): SelectOption[] {
  const below = (parentId: string | null, level: number): SelectOption[] =>
    tree.childrenOf(parentId).flatMap((folder) => [
      {
        value: folder.id,
        label: folder.name,
        selectedLabel: folder.path,
        level,
        icon: Folder,
        disabled: !canChoose(folder),
      },
      ...below(folder.id, level + 1),
    ]);

  return [
    {
      value: tree.root?.id ?? '',
      label: t('drive:rootFolder'),
      level: 0,
      icon: FolderOpen,
    },
    ...below(null, 1),
  ];
}
