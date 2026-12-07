import {
  ArrowsClockwise,
  CloudArrowUp,
  FolderSimplePlus,
  HardDrives,
} from '@phosphor-icons/react';
import type React from 'react';
import type { DriveExplorerState } from '../../hooks/use-drive-explorer';

interface DriveExplorerHeaderProps {
  explorer: DriveExplorerState;
}

export const DriveExplorerHeader: React.FC<DriveExplorerHeaderProps> = ({
  explorer,
}) => {
  const {
    t,
    isPrivileged,
    folders,
    allReports,
    filteredReports,
    totalSizeBytes,
    currentFolderSizeBytes,
    isRefreshing,
    handleRefreshSync,
    handleOpenUploadModal,
    handleOpenCreateFolderModal,
  } = explorer;

  return (
    <div className="bg-gradient-to-br from-surface via-white to-[#fffaf7] rounded-xl border border-peach-container shadow-sm p-6 flex flex-col gap-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-5 border-b border-surface-container">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center shrink-0 shadow-2xs">
            <HardDrives size={28} weight="duotone" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-black text-on-surface tracking-tight">
                {t('drive:title', 'Google Drive Document Vault')}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-peach-container text-on-peach-container border border-peach-border-strong">
                {t('drive:liveSynchronized', 'Live Synchronized')}
              </span>
            </div>
            <p className="text-xs text-outline mt-0.5">
              {t(
                'drive:headerDesc',
                'Browse Google Drive folder hierarchies, inspect activity reports, and manage community documents across all hubs.',
              )}
            </p>
          </div>
        </div>

        {/* Quick Actions (Upload, New Folder, Refresh) */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleRefreshSync}
            disabled={isRefreshing}
            className="h-10 px-3.5 rounded-lg bg-white hover:bg-surface-container-low border border-surface-container-highest text-on-surface-variant text-xs font-bold transition-all shadow-2xs flex items-center gap-2 cursor-pointer disabled:opacity-60"
            title={t('drive:refreshTitle', 'Refresh Google Drive catalog')}
          >
            <ArrowsClockwise
              size={16}
              className={`${isRefreshing ? 'animate-spin text-primary-container' : ''}`}
            />
            <span>{t('drive:refresh', 'Refresh')}</span>
          </button>

          {isPrivileged && (
            <>
              <button
                type="button"
                onClick={() => handleOpenCreateFolderModal()}
                className="h-10 px-3.5 rounded-lg bg-white hover:bg-surface-container-low border border-surface-container-highest text-on-surface-variant text-xs font-bold transition-all shadow-2xs flex items-center gap-2 cursor-pointer"
              >
                <FolderSimplePlus size={16} weight="bold" />
                <span>{t('drive:newFolder', 'New Folder')}</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenUploadModal()}
                className="h-10 px-4 rounded-lg bg-primary-container hover:bg-brand-primary-hover text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer"
              >
                <CloudArrowUp size={18} weight="bold" />
                <span>{t('drive:uploadDocuments', 'Upload Documents')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Storage & Indexing KPI Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
        <div className="p-3 rounded-lg bg-white border border-surface-container-highest shadow-2xs flex flex-col gap-1">
          <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
            {t('drive:stats.documentsIndexed', 'Documents Indexed')}
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-base font-black text-on-surface">
              {allReports.length}
            </span>
            <span className="text-[11px] text-outline">
              {t('drive:unitFiles', 'files')}
            </span>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-white border border-surface-container-highest shadow-2xs flex flex-col gap-1">
          <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
            {t('drive:stats.totalStorage', 'Total Storage Used')}
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-base font-black text-primary-container">
              {(totalSizeBytes / (1024 * 1024)).toFixed(2)}
            </span>
            <span className="text-[11px] text-outline">MB</span>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-white border border-surface-container-highest shadow-2xs flex flex-col gap-1">
          <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
            {t('drive:stats.activeFolders', 'Active Folders')}
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-base font-black text-on-surface">
              {folders.length}
            </span>
            <span className="text-[11px] text-outline">
              {t('drive:unitFolders', 'folders')}
            </span>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-white border border-surface-container-highest shadow-2xs flex flex-col gap-1">
          <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
            {t('drive:stats.currentView', 'Current View')}
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-base font-black text-success-text">
              {filteredReports.length}
            </span>
            <span className="text-[11px] text-outline">
              ({(currentFolderSizeBytes / (1024 * 1024)).toFixed(1)} MB)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
