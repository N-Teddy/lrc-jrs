import {
  type IDriveFolderOption,
  useCreateDriveFolderMutation,
  useRenameDriveFolderMutation,
  useTranslation,
} from '@jrs/client-core';
import { FolderPlus } from '@phosphor-icons/react';
import type React from 'react';
import { useId, useState } from 'react';
import { CustomSelect } from '../../../../components';
import { AppModal } from '../../../../components/AppModal';
import { Button } from '../../../../components/Button';
import { Input } from '../../../../components/Input';
import { ModalHeader } from '../../../../components/ModalHeader';
import type { DriveExplorerState } from '../../hooks/use-drive-explorer';
import { folderSelectOptions } from '../../utils/folder-tree';

interface FolderModalProps {
  explorer: DriveExplorerState;
  /** The folder to rename. A new one is created when absent. */
  folder?: IDriveFolderOption;
  /** Where to create the folder. The folder being shown when absent. */
  parentId?: string;
  onClose: () => void;
}

export function FolderModal({
  explorer: { tree, selectedFolder, selectFolder, canAddTo },
  folder,
  parentId: initialParentId,
  onClose,
}: FolderModalProps): React.ReactElement {
  const { t } = useTranslation();
  const id = useId();
  const [name, setName] = useState(folder?.name ?? '');
  const [parentId, setParentId] = useState(
    initialParentId ?? selectedFolder?.id ?? tree.root?.id ?? '',
  );
  const createFolder = useCreateDriveFolderMutation();
  const renameFolder = useRenameDriveFolderMutation();
  const isSaving = createFolder.isPending || renameFolder.isPending;
  const close = isSaving ? undefined : onClose;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      if (folder) {
        await renameFolder.mutateAsync({ id: folder.id, name: name.trim() });
      } else {
        const created = await createFolder.mutateAsync({
          name: name.trim(),
          parentId: parentId || undefined,
        });
        selectFolder(created.id);
      }
      onClose();
    } catch {
      // HttpService displays the localized API error.
    }
  };

  return (
    <AppModal
      isOpen
      onClose={close}
      closeOnEscape
      aria-labelledby={`${id}-title`}
    >
      <ModalHeader
        icon={FolderPlus}
        title={t(
          folder ? 'drive:renameFolderTitle' : 'drive:createFolderTitle',
        )}
        titleId={`${id}-title`}
        onClose={close}
      />
      <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
        {!folder && (
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={`${id}-parent`}
              className="text-xs font-bold text-on-surface-variant"
            >
              {t('drive:parentFolder')}
            </label>
            <CustomSelect
              id={`${id}-parent`}
              value={parentId}
              onChange={setParentId}
              options={folderSelectOptions(tree, t, canAddTo)}
              variant="form"
              size="sm"
              className="w-full"
            />
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`${id}-name`}
            className="text-xs font-bold text-on-surface-variant"
          >
            {t('drive:folderName')}
          </label>
          <Input
            variant="default"
            size="sm"
            id={`${id}-name`}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t('drive:folderNamePlaceholder')}
            className="bg-surface-container-low"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            variant="outline"
            size="md"
            onClick={onClose}
            disabled={isSaving}
          >
            {t('common:cancel')}
          </Button>
          <Button
            variant="primary"
            size="md"
            type="submit"
            loading={isSaving}
            disabled={!name.trim()}
          >
            {t('drive:saveFolder')}
          </Button>
        </div>
      </form>
    </AppModal>
  );
}
