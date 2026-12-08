import { CircleNotch, CloudArrowUp, X } from '@phosphor-icons/react';
import type React from 'react';
import { CustomSelect } from '../../../../components';
import { Button } from '../../../../components/Button';
import type { DriveExplorerState } from '../../hooks/use-drive-explorer';

interface UploadFilesModalProps {
  explorer: DriveExplorerState;
}

export const UploadFilesModal: React.FC<UploadFilesModalProps> = ({
  explorer,
}) => {
  const {
    t,
    uploadFolderOptions,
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
    handleUploadSubmit,
  } = explorer;

  return (
    <>
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-[500px] bg-white rounded-xl border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-surface-container flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center">
                  <CloudArrowUp size={20} weight="bold" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-on-surface">
                    {t('drive:uploadTitle', 'Upload Files to Google Drive')}
                  </h3>
                  <p className="text-[11px] text-outline">
                    {t(
                      'drive:uploadSubtitle',
                      'Select destination folder and files to archive into the community vault.',
                    )}
                  </p>
                </div>
              </div>
              <Button
                variant="custom"
                type="button"
                onClick={() => setIsUploadModalOpen(false)}
                className="w-7 h-7 rounded-md bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-outline hover:text-on-surface cursor-pointer"
              >
                <X size={14} />
              </Button>
            </div>

            <form
              onSubmit={handleUploadSubmit}
              className="p-5 flex flex-col gap-4"
            >
              {/* Destination Folder Selector */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="upload-folder-destination"
                  className="text-xs font-bold text-on-surface-variant"
                >
                  {t(
                    'drive:destFolderLabel',
                    'Destination Google Drive Folder',
                  )}
                </label>
                <CustomSelect
                  id="upload-folder-destination"
                  value={uploadFolderId}
                  onChange={(val) => setUploadFolderId(val)}
                  options={uploadFolderOptions}
                  placeholder={t(
                    'drive:selectDestFolder',
                    'Select destination folder...',
                  )}
                  variant="form"
                  size="sm"
                  className="w-full"
                />
              </div>

              {/* Files Dropzone */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="upload-file-picker-input"
                  className="text-xs font-bold text-on-surface-variant"
                >
                  {t('drive:filesToUpload', 'Files to Upload')}
                </label>
                <input
                  id="upload-file-picker-input"
                  ref={uploadFileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) {
                      setUploadFiles(Array.from(e.target.files));
                    }
                  }}
                />

                <div
                  onClick={() => uploadFileInputRef.current?.click()}
                  className="border-2 border-dashed border-surface-container-highest hover:border-primary-container rounded-xl p-5 flex flex-col items-center justify-center gap-2 text-center bg-surface-container-low/50 hover:bg-surface transition-colors cursor-pointer"
                >
                  <CloudArrowUp size={28} className="text-primary-container" />
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-on-surface">
                      {t(
                        'drive:dropzoneHint',
                        'Click to choose files or drag and drop',
                      )}
                    </span>
                    <span className="text-[11px] text-outline mt-0.5">
                      {t(
                        'drive:dropzoneFormats',
                        'PDF, DOCX, XLSX, Images up to 25MB each',
                      )}
                    </span>
                  </div>
                </div>

                {uploadFiles.length > 0 && (
                  <div className="flex flex-col gap-1.5 max-h-36 overflow-y-auto mt-2">
                    {uploadFiles.map((file, idx) => (
                      <div
                        key={`${file.name}-${idx}`}
                        className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex items-center justify-between text-xs"
                      >
                        <span className="truncate font-medium text-on-surface">
                          {file.name}
                        </span>
                        <Button
                          variant="custom"
                          type="button"
                          onClick={() =>
                            setUploadFiles((prev) =>
                              prev.filter((_, i) => i !== idx),
                            )
                          }
                          className="text-outline hover:text-error ml-2"
                        >
                          <X size={13} />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Summary Notes */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="upload-summary-input"
                  className="text-xs font-bold text-on-surface-variant"
                >
                  {t(
                    'drive:summaryLabel',
                    'Summary / Archival Notes (Optional)',
                  )}
                </label>
                <textarea
                  id="upload-summary-input"
                  value={uploadSummary}
                  onChange={(e) => setUploadSummary(e.target.value)}
                  placeholder={t(
                    'drive:summaryPlaceholder',
                    'e.g. Minutes and resolutions from the national leadership retreat...',
                  )}
                  rows={2}
                  className="p-2.5 rounded-lg bg-surface-container-low border border-surface-container-highest text-xs text-on-surface placeholder:text-outline outline-none focus:border-primary-container"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-container">
                <Button
                  variant="custom"
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="px-4 py-2 rounded-md bg-surface-container-low hover:bg-surface-container text-xs font-bold text-on-surface-variant cursor-pointer"
                >
                  {t('common:cancel', 'Cancel')}
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  type="submit"
                  disabled={isUploading || uploadFiles.length === 0}
                >
                  {isUploading ? (
                    <CircleNotch size={14} className="animate-spin" />
                  ) : (
                    <CloudArrowUp size={15} weight="bold" />
                  )}
                  <span>{t('drive:uploadNow', 'Upload Now')}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
