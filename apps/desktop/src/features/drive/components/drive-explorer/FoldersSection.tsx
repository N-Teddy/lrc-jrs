import {
  Folder,
  FolderOpen,
  FolderPlus,
  PencilSimple,
  Trash,
} from '@phosphor-icons/react';
import type React from 'react';
import Skeleton from 'react-loading-skeleton';
import { AppSkeletonTheme } from '../../../../components';
import { Button } from '../../../../components/Button';
import type { DriveExplorerState } from '../../hooks/use-drive-explorer';

interface FoldersSectionProps {
  explorer: DriveExplorerState;
}

export const FoldersSection: React.FC<FoldersSectionProps> = ({ explorer }) => {
  const {
    t,
    canManage,
    canAddTo,
    setSelectedFolderId,
    isFoldersLoading,
    directSubfolders,
    getAggregatedDocumentCount,
    setDeleteFolderTarget,
    handleOpenCreateFolderModal,
    handleOpenRenameFolderModal,
  } = explorer;

  return (
    <>
      {/* Folders Section (Rendered when subfolders exist in this directory or loading) */}
      {isFoldersLoading ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Folder
              size={16}
              weight="fill"
              className="text-primary-container"
            />
            <h3 className="text-xs font-bold text-on-surface uppercase tracking-wider">
              {t('drive:folders', 'Folders')}
            </h3>
          </div>
          <AppSkeletonTheme>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} height={64} borderRadius={12} />
              ))}
            </div>
          </AppSkeletonTheme>
        </div>
      ) : directSubfolders.length > 0 ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Folder
                size={16}
                weight="fill"
                className="text-primary-container"
              />
              <h3 className="text-xs font-bold text-on-surface uppercase tracking-wider">
                {t('drive:folders', 'Folders')}
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-surface-container-low text-on-surface-variant border border-surface-container-highest">
                {directSubfolders.length}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {directSubfolders.map((sub) => {
              const count = getAggregatedDocumentCount(sub.id);
              return (
                <div
                  key={sub.id}
                  onClick={() => setSelectedFolderId(sub.id)}
                  className="group relative flex items-center justify-between p-3.5 rounded-xl border border-surface-container-highest bg-white hover:border-primary-container/40 hover:shadow-md transition-all cursor-pointer select-none"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center shrink-0 group-hover:bg-primary-container group-hover:text-white transition-colors shadow-2xs">
                      <FolderOpen size={20} weight="fill" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-bold text-on-surface group-hover:text-primary-container transition-colors truncate">
                        {sub.name}
                      </span>
                      <span className="text-[11px] text-outline">
                        {count > 0
                          ? count === 1
                            ? t('drive:itemCount_one', '1 file')
                            : t('drive:itemCount_other', '{{count}} files', {
                                count,
                              })
                          : t('drive:empty', 'Empty')}
                      </span>
                    </div>
                  </div>

                  {canAddTo(sub) && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-0.5 shrink-0 ml-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Button
                        variant="custom"
                        type="button"
                        onClick={() => handleOpenCreateFolderModal(sub.id)}
                        className="p-1 rounded text-outline hover:text-primary-container hover:bg-surface-container-low transition-colors cursor-pointer"
                        title={t('drive:addSubfolder', 'Add subfolder')}
                      >
                        <FolderPlus size={13} weight="bold" />
                      </Button>
                      {canManage(sub) && (
                        <>
                          <Button
                            variant="custom"
                            type="button"
                            onClick={() => handleOpenRenameFolderModal(sub)}
                            className="p-1 rounded text-outline hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
                            title={t('drive:renameFolder', 'Rename folder')}
                          >
                            <PencilSimple size={13} weight="bold" />
                          </Button>
                          <Button
                            variant="custom"
                            type="button"
                            onClick={() => setDeleteFolderTarget(sub)}
                            className="p-1 rounded text-outline hover:text-error hover:bg-[#fff0ed] transition-colors cursor-pointer"
                            title={t(
                              'drive:deleteFolderTitle',
                              'Delete folder',
                            )}
                          >
                            <Trash size={13} weight="bold" />
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </>
  );
};
