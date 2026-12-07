import type { IDriveFileVaultItem, IDriveFolderOption } from '@jrs/client-core';
import {
  toast,
  useCreateDriveFolderMutation,
  useDeleteDriveFileMutation,
  useDeleteDriveFolderMutation,
  useRenameDriveFolderMutation,
  useUploadStandaloneDriveFilesMutation,
} from '@jrs/client-core';
import { openUrl } from '@tauri-apps/plugin-opener';
import type React from 'react';
import { useRef, useState } from 'react';
import type { IDriveFilePreview } from '../../activities/components/DriveFilePreviewModal';
import type { DriveExplorerData } from './use-drive-explorer-data';

export function useDriveExplorerActions(data: DriveExplorerData) {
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
  const [uploadSummary, setUploadSummary] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);
  const uploadFileInputRef = useRef<HTMLInputElement>(null);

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

  // Helper to open link in system browser
  const handleOpenLink = async (url: string) => {
    try {
      await openUrl(url);
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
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
    setUploadSummary('');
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
    setUploadFiles(files);
    setUploadFolderId(selectedFolderId !== 'ALL' ? selectedFolderId : '');
    setUploadSummary('');
    setIsUploadModalOpen(true);
  };

  // Submit standalone file upload
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadFiles.length === 0) {
      toast.error('Please select at least one file to upload.');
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
      if (uploadSummary.trim()) {
        formData.append('summary', uploadSummary.trim());
      }

      await uploadStandaloneMutation.mutateAsync({ formData });
      setIsUploadModalOpen(false);
      setUploadFiles([]);
      setUploadSummary('');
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
      toast.error('Folder name cannot be empty.');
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
    } catch (err: any) {
      alert(
        err?.response?.data?.message ||
          err?.message ||
          'Failed to delete folder.',
      );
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
    } catch (err: any) {
      alert(
        err?.response?.data?.message ||
          err?.message ||
          'Failed to delete file.',
      );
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
    uploadFolderId,
    setUploadFolderId,
    uploadSummary,
    setUploadSummary,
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
    handleOpenLink,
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
