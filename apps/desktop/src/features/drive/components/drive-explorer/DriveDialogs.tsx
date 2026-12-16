import {
  useDeleteDriveFileMutation,
  useDeleteDriveFolderMutation,
  useTranslation,
} from '@jrs/client-core';
import type React from 'react';
import { ConfirmDestructiveDialog } from '../../../../components';
import { DriveFilePreviewModal } from '../../../activities/components/DriveFilePreviewModal';
import type { DriveExplorerState } from '../../hooks/use-drive-explorer';
import { FolderModal } from './FolderModal';
import { UploadFilesModal } from './UploadFilesModal';

/** The one window that is open in the drive, if any. */
export function DriveDialogs({
  explorer,
}: {
  explorer: DriveExplorerState;
}): React.ReactElement | null {
  const { t } = useTranslation();
  const deleteFolder = useDeleteDriveFolderMutation();
  const deleteFile = useDeleteDriveFileMutation();
  const { dialog, closeDialog } = explorer;

  switch (dialog?.type) {
    case 'upload':
      return (
        <UploadFilesModal
          explorer={explorer}
          initialFiles={dialog.files}
          onClose={closeDialog}
        />
      );
    case 'create-folder':
    case 'rename-folder':
      return (
        <FolderModal
          explorer={explorer}
          folder={dialog.type === 'rename-folder' ? dialog.folder : undefined}
          parentId={
            dialog.type === 'create-folder' ? dialog.parentId : undefined
          }
          onClose={closeDialog}
        />
      );
    case 'preview-file':
      return <DriveFilePreviewModal file={dialog.file} onClose={closeDialog} />;
    case 'delete-folder':
      return (
        <ConfirmDestructiveDialog
          isOpen
          onClose={closeDialog}
          onConfirm={async () => {
            await deleteFolder.mutateAsync(dialog.folder.id);
          }}
          isConfirming={deleteFolder.isPending}
          title={t('drive:deleteFolderConfirmTitle')}
          message={t('drive:deleteFolderConfirmDesc', {
            name: dialog.folder.name,
          })}
          confirmLabel={t('drive:deleteFolder')}
          confirmingLabel={t('drive:deleting')}
        />
      );
    case 'delete-file':
      return (
        <ConfirmDestructiveDialog
          isOpen
          onClose={closeDialog}
          onConfirm={async () => {
            await deleteFile.mutateAsync(dialog.file.fileId);
          }}
          isConfirming={deleteFile.isPending}
          title={t('drive:deleteDocConfirmTitle')}
          message={t('drive:deleteDocConfirmDesc', {
            name: dialog.file.filename,
          })}
          confirmLabel={t('drive:deleteDocument')}
          confirmingLabel={t('drive:deleting')}
        />
      );
    default:
      return null;
  }
}
