import { useTranslation } from '@jrs/client-core';
import { CloudArrowUp, X } from '@phosphor-icons/react';
import type React from 'react';
import { useRef } from 'react';
import { Button } from '../../../../components/Button';
import { getFileIcon } from './report-upload.utils';

interface ReportFileDropzoneProps {
  selectedFiles: File[];
  onFilesAdded: (files: FileList | File[]) => void;
  onRemoveFile: (index: number) => void;
  hasExistingReports: boolean;
  disabled?: boolean;
}

export const ReportFileDropzone: React.FC<ReportFileDropzoneProps> = ({
  selectedFiles,
  onFilesAdded,
  onRemoveFile,
  hasExistingReports,
  disabled = false,
}) => {
  const { t } = useTranslation(['activities', 'common']);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!disabled && e.target.files && e.target.files.length > 0) {
      onFilesAdded(e.target.files);
    }
    // Reset input so same file can be reselected if needed
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!disabled && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesAdded(e.dataTransfer.files);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor="activity-report-file-input"
        className="text-xs font-bold text-on-surface flex items-center justify-between"
      >
        <span>
          {hasExistingReports
            ? t(
                'activities:reportsModal.uploadAdditional',
                'Upload Additional Files',
              )
            : t(
                'activities:reportsModal.selectReportFiles',
                'Select Report Files',
              )}
        </span>
        {selectedFiles.length > 0 && (
          <span className="text-[11px] font-bold text-primary-container">
            {t('activities:reportsModal.filesSelected', {
              count: selectedFiles.length,
              unit:
                selectedFiles.length === 1
                  ? t('activities:reportsModal.file', 'file')
                  : t('activities:reportsModal.files', 'files'),
              defaultValue: `${selectedFiles.length} files selected`,
            })}
          </span>
        )}
      </label>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => !disabled && fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-lg p-5 flex flex-col items-center justify-center text-center transition-all ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'} ${
          selectedFiles.length > 0
            ? 'border-primary-container bg-surface'
            : 'border-surface-container-highest hover:border-primary-container bg-surface-container-low/40'
        }`}
      >
        <input
          id="activity-report-file-input"
          ref={fileInputRef}
          type="file"
          multiple
          disabled={disabled}
          accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.xlsx"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="flex flex-col items-center gap-1.5">
          <div className="w-10 h-10 rounded-lg bg-surface-container-low text-primary-container flex items-center justify-center">
            <CloudArrowUp size={22} weight="duotone" />
          </div>
          <div>
            <span className="text-xs font-bold text-primary-container">
              {t(
                'activities:reportsModal.clickToChoose',
                'Click to choose files',
              )}
            </span>{' '}
            <span className="text-xs text-outline">
              {t('activities:reportsModal.orDragDrop', 'or drag & drop')}
            </span>
            <p className="text-[10px] text-outline mt-0.5">
              {t(
                'activities:reportsModal.dropHint',
                'Select one or multiple files: PDF, Word, Excel, or photos (up to 25MB each)',
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Selected Files Queue */}
      {selectedFiles.length > 0 && (
        <div className="flex flex-col gap-1.5 mt-2">
          <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
            {t('activities:reportsModal.filesToUpload', 'Files to upload:')}
          </span>
          <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto">
            {selectedFiles.map((file, idx) => (
              <div
                key={`${file.name}-${idx}`}
                className="bg-white rounded-lg border border-surface-container-highest p-2.5 flex items-center justify-between gap-3 shadow-2xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {getFileIcon(file.name)}
                  <div className="flex flex-col min-w-0">
                    <span className="font-bold text-xs text-on-surface truncate">
                      {file.name}
                    </span>
                    <span className="text-[10px] text-outline">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </span>
                  </div>
                </div>
                <Button
                  variant="custom"
                  type="button"
                  disabled={disabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveFile(idx);
                  }}
                  className="w-6 h-6 rounded-md bg-surface-container-low hover:bg-error-container text-outline hover:text-error flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X size={12} />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
