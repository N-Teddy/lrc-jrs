import {
  toast,
  useTranslation,
  useUploadStandaloneDriveFilesMutation,
} from '@jrs/client-core';
import { CloudArrowUp } from '@phosphor-icons/react';
import type React from 'react';
import { useId, useState } from 'react';
import { CustomSelect } from '../../../../components';
import { AppModal } from '../../../../components/AppModal';
import { Button } from '../../../../components/Button';
import { FilePicker } from '../../../../components/FilePicker';
import { ModalHeader } from '../../../../components/ModalHeader';
import type { DriveExplorerState } from '../../hooks/use-drive-explorer';
import { folderSelectOptions } from '../../utils/folder-tree';

interface UploadFilesModalProps {
  explorer: DriveExplorerState;
  initialFiles?: File[];
  onClose: () => void;
}

export function UploadFilesModal({
  explorer: { tree, selectedFolder, canAddTo },
  initialFiles = [],
  onClose,
}: UploadFilesModalProps): React.ReactElement {
  const { t } = useTranslation();
  const id = useId();
  const [files, setFiles] = useState(initialFiles);
  const [folderId, setFolderId] = useState(
    selectedFolder?.id ?? tree.root?.id ?? '',
  );
  const { mutateAsync: upload, isPending } =
    useUploadStandaloneDriveFilesMutation();
  const close = isPending ? undefined : onClose;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const formData = new FormData();
    for (const file of files) formData.append('files', file);
    if (folderId) formData.append('folderId', folderId);

    try {
      const { failed } = await upload({ formData });
      if (failed.length === 0) {
        onClose();
        return;
      }
      // Only these are sent again on the next try.
      const failedIndexes = failed.map(({ index }) => index);
      setFiles(files.filter((_, index) => failedIndexes.includes(index)));
      toast.error(
        t('drive:uploadFailedFiles', {
          files: failed.map(({ filename }) => filename).join(', '),
        }),
      );
    } catch {
      // HttpService displays the localized API error.
    }
  };

  return (
    <AppModal
      isOpen
      onClose={close}
      closeOnBackdrop={false}
      closeOnEscape
      aria-labelledby={`${id}-title`}
    >
      <ModalHeader
        icon={CloudArrowUp}
        title={t('drive:uploadTitle')}
        subtitle={t('drive:uploadSubtitle')}
        titleId={`${id}-title`}
        onClose={close}
      />
      <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`${id}-folder`}
            className="text-xs font-bold text-on-surface"
          >
            {t('drive:destFolderLabel')}
          </label>
          <CustomSelect
            id={`${id}-folder`}
            value={folderId}
            onChange={setFolderId}
            options={folderSelectOptions(tree, t, canAddTo)}
            disabled={isPending}
            variant="form"
            size="sm"
            className="w-full"
          />
        </div>

        <FilePicker
          label={t('drive:filesToUpload')}
          files={files}
          onChange={setFiles}
          disabled={isPending}
        />

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            variant="outline"
            size="md"
            onClick={onClose}
            disabled={isPending}
          >
            {t('common:cancel')}
          </Button>
          <Button
            variant="primary"
            size="md"
            type="submit"
            loading={isPending}
            disabled={files.length === 0}
          >
            {!isPending && <CloudArrowUp size={15} weight="bold" />}
            {t('drive:uploadNow')}
          </Button>
        </div>
      </form>
    </AppModal>
  );
}
