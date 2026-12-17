import { useAuth, useTranslation } from '@jrs/client-core';
import { UserRole } from '@jrs/shared';
import type React from 'react';
import { useState } from 'react';
import { QueryErrorNotice } from '../../components/QueryErrorNotice';
import { addReportFiles } from '../../shared/files';
import { DriveDialogs } from './components/drive-explorer/DriveDialogs';
import { DriveExplorerHeader } from './components/drive-explorer/DriveExplorerHeader';
import { ExplorerBreadcrumbBar } from './components/drive-explorer/ExplorerBreadcrumbBar';
import { FilesDisplay } from './components/drive-explorer/FilesDisplay';
import { FilesToolbar } from './components/drive-explorer/FilesToolbar';
import { FoldersSection } from './components/drive-explorer/FoldersSection';
import { useDriveExplorer } from './hooks/use-drive-explorer';

/** A MEMBER reads their own town's files; only an AP or a PC changes them. */
const DRIVE_ROLES: readonly UserRole[] = [
  UserRole.AP,
  UserRole.PC,
  UserRole.MEMBER,
];

export const DriveExplorerFeature: React.FC = () => {
  const { user } = useAuth();
  if (!user || !DRIVE_ROLES.includes(user.role)) return null;
  return <DriveExplorerContent />;
};

const DriveExplorerContent: React.FC = () => {
  const { t } = useTranslation();
  const explorer = useDriveExplorer();
  const { canAddHere, openDialog } = explorer;
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-200">
      {/* 1. Hero Header & Quota Dashboard */}
      <DriveExplorerHeader explorer={explorer} />

      {explorer.isError && (
        <QueryErrorNotice
          message={t('drive:loadFailed')}
          onRetry={explorer.refresh}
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
          if (!canAddHere) return;
          const files = addReportFiles([], e.dataTransfer.files);
          if (files.length > 0) openDialog({ type: 'upload', files });
        }}
        className={`w-full flex flex-col gap-5 relative rounded-xl transition-all ${
          isDraggingOver
            ? 'outline-2 outline-dashed outline-primary-container bg-surface/60 p-2'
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

      <DriveDialogs explorer={explorer} />
    </div>
  );
};
