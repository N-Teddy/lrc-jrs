import { useAuth, useTranslation } from '@jrs/client-core';
import { UserRole } from '@jrs/shared';
import type React from 'react';
import { QueryErrorNotice } from '../../components/QueryErrorNotice';
import { DriveFilePreviewModal } from '../activities/components/DriveFilePreviewModal';
import { DriveDeleteDialogs } from './components/drive-explorer/DriveDeleteDialogs';
import { DriveExplorerHeader } from './components/drive-explorer/DriveExplorerHeader';
import { ExplorerBreadcrumbBar } from './components/drive-explorer/ExplorerBreadcrumbBar';
import { FilesDisplay } from './components/drive-explorer/FilesDisplay';
import { FilesToolbar } from './components/drive-explorer/FilesToolbar';
import { FolderModal } from './components/drive-explorer/FolderModal';
import { FoldersSection } from './components/drive-explorer/FoldersSection';
import { UploadFilesModal } from './components/drive-explorer/UploadFilesModal';
import { useDriveExplorer } from './hooks/use-drive-explorer';

export const DriveExplorerFeature: React.FC = () => {
  const { user } = useAuth();
  if (user?.role !== UserRole.AP && user?.role !== UserRole.PC) return null;
  return <DriveExplorerContent />;
};

const DriveExplorerContent: React.FC = () => {
  const { t } = useTranslation();
  const explorer = useDriveExplorer();
  const {
    canAddHere,
    isDraggingOver,
    setIsDraggingOver,
    handleDropFiles,
    previewFile,
    setPreviewFile,
  } = explorer;

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-200">
      {/* 1. Hero Header & Quota Dashboard */}
      <DriveExplorerHeader explorer={explorer} />

      {(explorer.isFoldersError || explorer.isDriveFilesError) && (
        <QueryErrorNotice
          message={t(
            'drive:loadFailed',
            'Could not load Drive files or folders. Showing the last loaded data where available.',
          )}
          retryLabel={t('common:tryAgain', 'Try again')}
          onRetry={() => {
            void Promise.all([
              explorer.refetchFolders(),
              explorer.refetchDriveFiles(),
            ]);
          }}
        />
      )}

      {/* 2. Full-Width Folder & Document Explorer Workspace */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(canAddHere);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingOver(false);
          if (canAddHere && e.dataTransfer.files) {
            handleDropFiles(Array.from(e.dataTransfer.files));
          }
        }}
        className={`w-full flex flex-col gap-5 relative rounded-xl transition-all ${
          isDraggingOver
            ? 'ring-2 ring-primary-container ring-dashed bg-surface/60 p-2'
            : ''
        }`}
      >
        {/* Navigation & Breadcrumb Header Bar */}
        <ExplorerBreadcrumbBar explorer={explorer} />

        {/* Folders Section (Rendered when subfolders exist in this directory or loading) */}
        <FoldersSection explorer={explorer} />

        {/* Files Section */}
        <div className="flex flex-col gap-3">
          {/* Section Toolbar */}
          <FilesToolbar explorer={explorer} />

          {/* Files Display (Grid or Table) */}
          <FilesDisplay explorer={explorer} />
        </div>
      </div>

      {/* 3. Modals */}
      <UploadFilesModal explorer={explorer} />
      <FolderModal explorer={explorer} />
      <DriveDeleteDialogs explorer={explorer} />

      {/* Document Preview Modal */}
      {previewFile && (
        <DriveFilePreviewModal
          isOpen={Boolean(previewFile)}
          onClose={() => setPreviewFile(null)}
          file={previewFile}
        />
      )}
    </div>
  );
};
