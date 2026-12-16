import { useTranslation } from '@jrs/client-core';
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
  const { t } = useTranslation();
  const { canAddHere, tree, selectedFolder, selectFolder, openDialog } =
    explorer;
  const path = [
    { id: null, name: t('drive:documentVault') },
    ...(selectedFolder ? tree.pathTo(selectedFolder) : []),
  ];

  return (
    <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      {/* Left: Up button + Breadcrumb Trail */}
      <div className="flex items-center gap-2 flex-wrap min-w-0">
        {selectedFolder && (
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              selectFolder(tree.parentOf(selectedFolder)?.id ?? null)
            }
            className="shrink-0"
            title={t('drive:upOneLevel')}
          >
            <ArrowLeft size={13} weight="bold" />
            <span>{t('drive:upOneLevel')}</span>
          </Button>
        )}

        {/* Breadcrumb Trail */}
        <nav className="flex items-center gap-1 flex-wrap text-xs font-semibold">
          {path.map((crumb, idx) => {
            const isLast = idx === path.length - 1;
            const isRootCrumb = idx === 0;

            return (
              <div
                key={crumb.id ?? 'vault'}
                className="flex items-center gap-1"
              >
                {idx > 0 && (
                  <CaretRight
                    size={12}
                    weight="bold"
                    className="text-border-strong shrink-0"
                  />
                )}
                <Button
                  variant="custom"
                  onClick={() => selectFolder(crumb.id)}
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
        {canAddHere && (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => openDialog({ type: 'create-folder' })}
              title={t('drive:newFolder')}
            >
              <FolderSimplePlus
                size={14}
                weight="bold"
                className="text-primary-container"
              />
              <span>{t('drive:newFolder')}</span>
            </Button>

            <Button
              size="sm"
              onClick={() => openDialog({ type: 'upload' })}
              title={t('drive:uploadDocuments')}
            >
              <CloudArrowUp size={15} weight="bold" />
              <span>{t('common:upload')}</span>
            </Button>
          </>
        )}
      </div>
    </div>
  );
};
