import { CircleNotch, FolderPlus, X } from '@phosphor-icons/react';
import type React from 'react';
import { CustomSelect } from '../../../../components';
import type { DriveExplorerState } from '../../hooks/use-drive-explorer';

interface FolderModalProps {
  explorer: DriveExplorerState;
}

export const FolderModal: React.FC<FolderModalProps> = ({ explorer }) => {
  const {
    t,
    parentFolderOptions,
    folderModalState,
    setFolderModalState,
    folderNameInput,
    setFolderNameInput,
    folderParentIdInput,
    setFolderParentIdInput,
    isFolderSubmitting,
    handleFolderSubmit,
  } = explorer;

  return (
    <>
      {folderModalState && (
        <div className="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-[440px] bg-white rounded-xl border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-surface-container flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center">
                  <FolderPlus size={20} weight="bold" />
                </div>
                <h3 className="text-sm font-bold text-on-surface">
                  {folderModalState.mode === 'create'
                    ? t(
                        'drive:createFolderTitle',
                        'Create New Google Drive Folder',
                      )
                    : t('drive:renameFolderTitle', 'Rename Folder')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFolderModalState(null)}
                className="w-7 h-7 rounded-md bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-outline hover:text-on-surface cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <form
              onSubmit={handleFolderSubmit}
              className="p-5 flex flex-col gap-4"
            >
              {folderModalState.mode === 'create' && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="folder-parent-select"
                    className="text-xs font-bold text-on-surface-variant"
                  >
                    {t('drive:parentFolder', 'Parent Folder')}
                  </label>
                  <CustomSelect
                    id="folder-parent-select"
                    value={folderParentIdInput}
                    onChange={(val) => setFolderParentIdInput(val)}
                    options={parentFolderOptions}
                    placeholder={t(
                      'drive:selectParentFolder',
                      'Select parent folder...',
                    )}
                    variant="form"
                    size="sm"
                    className="w-full"
                  />
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="folder-name-input"
                  className="text-xs font-bold text-on-surface-variant"
                >
                  {t('drive:folderName', 'Folder Name')}
                </label>
                <input
                  id="folder-name-input"
                  type="text"
                  value={folderNameInput}
                  onChange={(e) => setFolderNameInput(e.target.value)}
                  placeholder={t(
                    'drive:folderNamePlaceholder',
                    'e.g. 2026 Retreats',
                  )}
                  className="h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container-highest text-xs text-on-surface outline-none focus:border-primary-container"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-container">
                <button
                  type="button"
                  onClick={() => setFolderModalState(null)}
                  className="px-4 py-2 rounded-md bg-surface-container-low hover:bg-surface-container text-xs font-bold text-on-surface-variant cursor-pointer"
                >
                  {t('common:cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isFolderSubmitting || !folderNameInput.trim()}
                  className="px-5 py-2 rounded-md bg-primary-container hover:bg-brand-primary-hover text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  {isFolderSubmitting && (
                    <CircleNotch size={14} className="animate-spin" />
                  )}
                  <span>{t('drive:saveFolder', 'Save Folder')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
