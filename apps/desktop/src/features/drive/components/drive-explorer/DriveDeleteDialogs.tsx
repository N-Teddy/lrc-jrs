import { Trash } from '@phosphor-icons/react';
import type React from 'react';
import type { DriveExplorerState } from '../../hooks/use-drive-explorer';

interface DriveDeleteDialogsProps {
  explorer: DriveExplorerState;
}

export const DriveDeleteDialogs: React.FC<DriveDeleteDialogsProps> = ({
  explorer,
}) => {
  const {
    t,
    deleteFolderTarget,
    setDeleteFolderTarget,
    isDeletingFolder,
    deleteFileTarget,
    setDeleteFileTarget,
    isDeletingFile,
    handleConfirmDeleteFolder,
    handleConfirmDeleteFile,
  } = explorer;

  return (
    <>
      {deleteFolderTarget && (
        <div className="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-[420px] bg-white rounded-xl border border-surface-container-highest shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-error-container text-error flex items-center justify-center shrink-0">
                <Trash size={20} weight="bold" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-on-surface">
                  {t(
                    'drive:deleteFolderConfirmTitle',
                    'Delete Google Drive Folder?',
                  )}
                </h3>
                <p className="text-xs text-outline mt-0.5">
                  {t('drive:deleteFolderConfirmDesc', {
                    name: deleteFolderTarget.name,
                    defaultValue: 'Are you sure you want to delete {{name}}?',
                  })}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-container">
              <button
                type="button"
                onClick={() => setDeleteFolderTarget(null)}
                className="px-4 py-2 rounded-md bg-surface-container-low hover:bg-surface-container text-xs font-bold text-on-surface-variant cursor-pointer"
              >
                {t('common:cancel', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={isDeletingFolder}
                onClick={handleConfirmDeleteFolder}
                className="px-5 py-2 rounded-md bg-error hover:bg-on-error-container text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {isDeletingFolder
                  ? t('drive:deleting', 'Deleting...')
                  : t('drive:deleteFolder', 'Delete Folder')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete File Dialog */}
      {deleteFileTarget && (
        <div className="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-[420px] bg-white rounded-xl border border-surface-container-highest shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-error-container text-error flex items-center justify-center shrink-0">
                <Trash size={20} weight="bold" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-on-surface">
                  {t('drive:deleteDocConfirmTitle', 'Delete Document?')}
                </h3>
                <p className="text-xs text-outline mt-0.5">
                  {t('drive:deleteDocConfirmDesc', {
                    name: deleteFileTarget.filename,
                    defaultValue:
                      'Are you sure you want to permanently delete {{name}} from Google Drive?',
                  })}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-container">
              <button
                type="button"
                onClick={() => setDeleteFileTarget(null)}
                className="px-4 py-2 rounded-md bg-surface-container-low hover:bg-surface-container text-xs font-bold text-on-surface-variant cursor-pointer"
              >
                {t('common:cancel', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={isDeletingFile}
                onClick={handleConfirmDeleteFile}
                className="px-5 py-2 rounded-md bg-error hover:bg-on-error-container text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {isDeletingFile
                  ? t('drive:deleting', 'Deleting...')
                  : t('drive:deleteDocument', 'Delete Document')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
