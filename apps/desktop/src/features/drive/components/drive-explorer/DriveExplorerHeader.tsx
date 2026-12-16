import { type IDriveFileVaultItem, useTranslation } from '@jrs/client-core';
import {
  ArrowsClockwise,
  CloudArrowUp,
  FolderSimplePlus,
  HardDrives,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';
import { formatFileSize } from '../../../../shared/files';
import type { DriveExplorerState } from '../../hooks/use-drive-explorer';

interface DriveExplorerHeaderProps {
  explorer: DriveExplorerState;
}

const totalSize = (files: IDriveFileVaultItem[]) =>
  formatFileSize(files.reduce((sum, file) => sum + (file.fileSize ?? 0), 0));

export const DriveExplorerHeader: React.FC<DriveExplorerHeaderProps> = ({
  explorer,
}) => {
  const { t } = useTranslation();
  const {
    canAddHere,
    folderCount,
    allFiles,
    visibleFiles,
    isRefreshing,
    refresh,
    openDialog,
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
                {t('drive:title')}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-peach-container text-on-peach-container border border-peach-border-strong">
                {t('drive:liveSynchronized')}
              </span>
            </div>
            <p className="text-xs text-outline mt-0.5">
              {t('drive:headerDesc')}
            </p>
          </div>
        </div>

        {/* Quick Actions (Upload, New Folder, Refresh) */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="outline"
            size="md"
            type="button"
            onClick={refresh}
            disabled={isRefreshing}
            title={t('drive:refreshTitle')}
          >
            <ArrowsClockwise
              size={16}
              className={`${isRefreshing ? 'animate-spin text-primary-container' : ''}`}
            />
            <span>{t('drive:refresh')}</span>
          </Button>

          {canAddHere && (
            <>
              <Button
                variant="custom"
                type="button"
                onClick={() => openDialog({ type: 'create-folder' })}
                className="h-10 px-3.5 rounded-lg bg-white hover:bg-surface-container-low border border-surface-container-highest text-on-surface-variant text-xs font-bold transition-all shadow-2xs flex items-center gap-2 cursor-pointer"
              >
                <FolderSimplePlus size={16} weight="bold" />
                <span>{t('drive:newFolder')}</span>
              </Button>

              <Button
                variant="custom"
                type="button"
                onClick={() => openDialog({ type: 'upload' })}
                className="h-10 px-4 rounded-lg bg-primary-container hover:bg-brand-primary-hover text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer"
              >
                <CloudArrowUp size={18} weight="bold" />
                <span>{t('drive:uploadDocuments')}</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Storage & Indexing KPI Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
        <div className="p-3 rounded-lg bg-white border border-surface-container-highest shadow-2xs flex flex-col gap-1">
          <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
            {t('drive:stats.documentsIndexed')}
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-base font-black text-on-surface">
              {allFiles.length}
            </span>
            <span className="text-[11px] text-outline">
              {t('drive:unitFiles')}
            </span>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-white border border-surface-container-highest shadow-2xs flex flex-col gap-1">
          <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
            {t('drive:stats.totalStorage')}
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-base font-black text-primary-container">
              {totalSize(allFiles)}
            </span>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-white border border-surface-container-highest shadow-2xs flex flex-col gap-1">
          <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
            {t('drive:stats.activeFolders')}
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-base font-black text-on-surface">
              {folderCount}
            </span>
            <span className="text-[11px] text-outline">
              {t('drive:unitFolders')}
            </span>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-white border border-surface-container-highest shadow-2xs flex flex-col gap-1">
          <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
            {t('drive:stats.currentView')}
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-base font-black text-success-text">
              {visibleFiles.length}
            </span>
            <span className="text-[11px] text-outline">
              ({totalSize(visibleFiles)})
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
