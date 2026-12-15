import type { IDriveFileVaultItem, IDriveFolderOption } from '@jrs/client-core';
import {
  toast,
  useCreateDriveFolderMutation,
  useDeleteDriveFileMutation,
  useDeleteDriveFolderMutation,
  useRenameDriveFolderMutation,
  useTranslation,
  useUploadStandaloneDriveFilesMutation,
} from '@jrs/client-core';
import type React from 'react';
import { useRef, useState } from 'react';
import type { IDriveFilePreview } from '../../activities/components/DriveFilePreviewModal';
import type { DriveExplorerData } from './use-drive-explorer-data';

const MAX_UPLOAD_FILE_SIZE = 25 * 1024 * 1024;
const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  'pdf',
  'csv',
  'txt',
  'jpg',
  'jpeg',
  'png',
  'gif',
  'webp',
]);

export function useDriveExplorerActions(data: DriveExplorerData) {
  const { t } = useTranslation();
  const {
    selectedFolderId,
    setSelectedFolderId,
    refetchDriveFiles,
    refetchFolders,
  } = data;
  const [previewFile, setPreviewFile] = useState<IDriveFilePreview | null>(
    null,
  );

  // Drag and drop state
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  // Standalone Upload State
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploadFolderId, setUploadFolderId] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);
  const uploadFileInputRef = useRef<HTMLInputElement>(null);
  const validateUploadFiles = (files: File[]) => {
    const validFiles: File[] = [];
    const oversizedFiles: string[] = [];
    const unsupportedFiles: string[] = [];

    for (const file of files) {
      const extension = file.name.split('.').pop()?.toLowerCase();
      if (!extension || !ALLOWED_UPLOAD_EXTENSIONS.has(extension)) {
        unsupportedFiles.push(file.name);
      } else if (file.size > MAX_UPLOAD_FILE_SIZE) {
        oversizedFiles.push(file.name);
      } else {
        validFiles.push(file);
      }
    }

    if (unsupportedFiles.length > 0) {
      toast.error(
        t('drive:unsupportedUploadFileType', {
          name: unsupportedFiles[0],
          defaultValue: `"${unsupportedFiles[0]}" is not a supported file type.`,
        }),
      );
    }
    if (oversizedFiles.length > 0) {
      toast.error(
        t('drive:uploadFileTooLarge', {
          name: oversizedFiles[0],
          defaultValue: `"${oversizedFiles[0]}" exceeds the 25 MB limit.`,
        }),
      );
    }

    return validFiles;
  };

  // Folder CRUD States
  const [folderModalState, setFolderModalState] = useState<{
    mode: 'create' | 'rename';
    folder?: IDriveFolderOption;
    parentId?: string;
  } | null>(null);
  const [folderNameInput, setFolderNameInput] = useState('');
  const [folderParentIdInput, setFolderParentIdInput] = useState('');
  const [isFolderSubmitting, setIsFolderSubmitting] = useState(false);

  const [deleteFolderTarget, setDeleteFolderTarget] =
    useState<IDriveFolderOption | null>(null);
  const [isDeletingFolder, setIsDeletingFolder] = useState(false);

  // File Deletion State
  const [deleteFileTarget, setDeleteFileTarget] =
    useState<IDriveFileVaultItem | null>(null);
  const [isDeletingFile, setIsDeletingFile] = useState(false);

  // Refresh State
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Mutations
  const uploadStandaloneMutation = useUploadStandaloneDriveFilesMutation();
  const deleteFileMutation = useDeleteDriveFileMutation();
  const createFolderMutation = useCreateDriveFolderMutation();
  const renameFolderMutation = useRenameDriveFolderMutation();
  const deleteFolderMutation = useDeleteDriveFolderMutation();

  // Helper to open file preview
  const handlePreview = (rep: IDriveFileVaultItem) => {
    setPreviewFile({
      fileId: rep.fileId,
      filename: rep.filename,
      webViewLink: rep.webViewLink,
      fileSize: rep.fileSize,
      uploadedAt: rep.uploadedAt,
    });
  };

  // Refresh Sync Handler
  const handleRefreshSync = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([refetchDriveFiles(), refetchFolders()]);
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  // Open standalone upload modal
  const handleOpenUploadModal = (targetFId?: string) => {
    const dest =
      targetFId || (selectedFolderId !== 'ALL' ? selectedFolderId : '');
    setUploadFolderId(dest);
    setUploadFiles([]);
    setIsUploadModalOpen(true);
  };

  // Open create folder modal
  const handleOpenCreateFolderModal = (parentId?: string) => {
    setFolderModalState({
      mode: 'create',
      parentId:
        parentId || (selectedFolderId !== 'ALL' ? selectedFolderId : ''),
    });
    setFolderNameInput('');
    setFolderParentIdInput(
      parentId || (selectedFolderId !== 'ALL' ? selectedFolderId : ''),
    );
  };

  // Open rename folder modal
  const handleOpenRenameFolderModal = (folder: IDriveFolderOption) => {
    setFolderModalState({
      mode: 'rename',
      folder,
    });
    setFolderNameInput(folder.name);
    setFolderParentIdInput(folder.parentId || '');
  };

  // Drag and Drop files upload handler
  const handleDropFiles = (files: File[]) => {
    if (files.length === 0) return;
    const validFiles = validateUploadFiles(files);
    if (validFiles.length === 0) return;
    setUploadFiles(validFiles);
    setUploadFolderId(selectedFolderId !== 'ALL' ? selectedFolderId : '');
    setUploadSummary('');
    setIsUploadModalOpen(true);
  };

  // Submit standalone file upload
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadFiles.length === 0) {
      toast.error(
        t(
          'drive:selectFilesToUpload',
          'Please select at least one file to upload.',
        ),
      );
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      for (const f of uploadFiles) {
        formData.append('files', f);
      }
      if (uploadFolderId) {
        formData.append('folderId', uploadFolderId);
      }
      const result = await uploadStandaloneMutation.mutateAsync({ formData });
      const failures = result?.data?.failed ?? [];
      const uploadedCount = result?.data?.uploaded?.length ?? 0;
      if (uploadedCount > 0) {
        toast.success(
          t('drive:uploadSuccessCount', {
            count: uploadedCount,
            defaultValue: `Uploaded ${uploadedCount} file${uploadedCount === 1 ? '' : 's'}.`,
          }),
        );
      }
      if (failures.length > 0) {
        const failedIndexes = new Set(failures.map((file) => file.index));
        setUploadFiles((current) =>
          current.filter((_, index) => failedIndexes.has(index)),
        );
        toast.error(
          t('drive:uploadFailedFiles', {
            files: failures.map((file) => file.filename).join(', '),
            defaultValue: `Could not upload: ${failures.map((file) => file.filename).join(', ')}`,
          }),
        );
      } else {
        setIsUploadModalOpen(false);
        setUploadFiles([]);
      }
    } catch {
      // HttpService displays the localized API error.
    } finally {
      setIsUploading(false);
    }
  };

  // Submit folder create or rename
  const handleFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = folderNameInput.trim();
    if (!name) {
      toast.error(t('drive:folderNameEmpty', 'Folder name cannot be empty.'));
      return;
    }

    setIsFolderSubmitting(true);

    try {
      if (folderModalState?.mode === 'create') {
        const created = await createFolderMutation.mutateAsync({
          name,
          parentId: folderParentIdInput || undefined,
        });
        if (created?.id) {
          setSelectedFolderId(created.id);
        }
      } else if (
        folderModalState?.mode === 'rename' &&
        folderModalState.folder
      ) {
        await renameFolderMutation.mutateAsync({
          id: folderModalState.folder.id,
          name,
        });
      }
      setFolderModalState(null);
      setFolderNameInput('');
    } catch {
      // HttpService displays the localized API error.
    } finally {
      setIsFolderSubmitting(false);
    }
  };

  // Confirm delete folder
  const handleConfirmDeleteFolder = async () => {
    if (!deleteFolderTarget) return;
    setIsDeletingFolder(true);
    try {
      await deleteFolderMutation.mutateAsync(deleteFolderTarget.id);
      if (selectedFolderId === deleteFolderTarget.id) {
        setSelectedFolderId('ALL');
      }
      setDeleteFolderTarget(null);
    } catch {
      // HttpService displays the localized API error.
    } finally {
      setIsDeletingFolder(false);
    }
  };

  // Confirm delete file
  const handleConfirmDeleteFile = async () => {
    if (!deleteFileTarget) return;
    setIsDeletingFile(true);
    try {
      await deleteFileMutation.mutateAsync(deleteFileTarget.fileId);
      setDeleteFileTarget(null);
    } catch {
      // HttpService displays the localized API error.
    } finally {
      setIsDeletingFile(false);
    }
  };

  return {
    previewFile,
    setPreviewFile,
    isDraggingOver,
    setIsDraggingOver,
    isUploadModalOpen,
    setIsUploadModalOpen,
    uploadFiles,
    setUploadFiles,
    validateUploadFiles,
    uploadFolderId,
    setUploadFolderId,
    isUploading,
    uploadFileInputRef,
    folderModalState,
    setFolderModalState,
    folderNameInput,
    setFolderNameInput,
    folderParentIdInput,
    setFolderParentIdInput,
    isFolderSubmitting,
    setIsFolderSubmitting,
    deleteFolderTarget,
    setDeleteFolderTarget,
    isDeletingFolder,
    deleteFileTarget,
    setDeleteFileTarget,
    isDeletingFile,
    isRefreshing,
    handlePreview,
    handleRefreshSync,
    handleOpenUploadModal,
    handleOpenCreateFolderModal,
    handleOpenRenameFolderModal,
    handleDropFiles,
    handleUploadSubmit,
    handleFolderSubmit,
    handleConfirmDeleteFolder,
    handleConfirmDeleteFile,
  };
}
