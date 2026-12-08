import {
  ArrowLeft,
  CaretRight,
  CloudArrowUp,
  Folder,
  FolderSimplePlus,
  HardDrives,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';
import type { DriveExplorerState } from '../../hooks/use-drive-explorer';

interface ExplorerBreadcrumbBarProps {
  explorer: DriveExplorerState;
}

export const ExplorerBreadcrumbBar: React.FC<ExplorerBreadcrumbBarProps> = ({
  explorer,
}) => {
  const {
    t,
    isPrivileged,
    selectedFolderId,
    setSelectedFolderId,
    folderDetailMap,
    rootFolder,
    breadcrumbTrail,
    handleOpenUploadModal,
    handleOpenCreateFolderModal,
  } = explorer;

  return (
    <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      {/* Left: Up button + Breadcrumb Trail */}
      <div className="flex items-center gap-2 flex-wrap min-w-0">
        {selectedFolderId !== 'ALL' && (
          <Button
            variant="custom"
            type="button"
            onClick={() => {
              const current = folderDetailMap.get(selectedFolderId);
              if (
                current?.parentId &&
                current.parentId !== 'root' &&
                current.parentId !== 'mock-root' &&
                current.parentId !== rootFolder?.id
              ) {
                setSelectedFolderId(current.parentId);
              } else {
                setSelectedFolderId('ALL');
              }
            }}
            className="h-8 px-2.5 rounded-lg bg-surface-container-low hover:bg-primary-container text-on-surface-variant hover:text-white border border-surface-container-highest text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs"
            title={t('drive:upOneLevel', 'Up')}
          >
            <ArrowLeft size={13} weight="bold" />
            <span>{t('drive:upOneLevel', 'Up')}</span>
          </Button>
        )}

        {/* Breadcrumb Trail */}
        <nav className="flex items-center gap-1 flex-wrap text-xs font-semibold">
          {breadcrumbTrail.map((crumb, idx) => {
            const isLast = idx === breadcrumbTrail.length - 1;
            const isRootCrumb = idx === 0;

            return (
              <div key={crumb.id} className="flex items-center gap-1">
                {idx > 0 && (
                  <CaretRight
                    size={12}
                    weight="bold"
                    className="text-border-strong shrink-0"
                  />
                )}
                <Button
                  variant="custom"
                  type="button"
                  onClick={() => setSelectedFolderId(crumb.id)}
                  className={`px-2 py-1 rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                    isLast
                      ? 'bg-on-primary-container text-primary-container font-black border border-peach-container'
                      : 'text-on-surface-variant hover:text-primary-container hover:bg-surface-container-low'
                  }`}
                >
                  {isRootCrumb ? (
                    <HardDrives
                      size={14}
                      weight={isLast ? 'fill' : 'bold'}
                      className="shrink-0"
                    />
                  ) : (
                    <Folder
                      size={14}
                      weight={isLast ? 'fill' : 'bold'}
                      className="shrink-0"
                    />
                  )}
                  <span className="truncate max-w-[180px]">{crumb.name}</span>
                </Button>
              </div>
            );
          })}
        </nav>
      </div>

      {/* Right: Quick actions for current folder */}
      <div className="flex items-center gap-2 shrink-0">
        {isPrivileged && (
          <>
            <Button
              variant="custom"
              type="button"
              onClick={() => handleOpenCreateFolderModal()}
              className="h-8 px-2.5 rounded-lg bg-white hover:bg-surface-container-low border border-surface-container-highest text-on-surface-variant text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
              title={t('drive:newFolder', 'New Folder')}
            >
              <FolderSimplePlus
                size={14}
                weight="bold"
                className="text-primary-container"
              />
              <span>{t('drive:newFolder', 'New Folder')}</span>
            </Button>

            <Button
              variant="custom"
              type="button"
              onClick={() => handleOpenUploadModal()}
              className="h-8 px-3 rounded-lg bg-primary-container hover:bg-brand-primary-hover text-white text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
              title={t('drive:uploadDocuments', 'Upload Documents')}
            >
              <CloudArrowUp size={15} weight="bold" />
              <span>{t('common:upload', 'Upload')}</span>
            </Button>
          </>
        )}
      </div>
    </div>
  );
};
