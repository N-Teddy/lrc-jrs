import { useTranslation } from '@jrs/client-core';
import { REPORT_UPLOAD } from '@jrs/shared';
import { CloudArrowUp, X } from '@phosphor-icons/react';
import type React from 'react';
import { useId } from 'react';
import {
  addReportFiles,
  formatFileSize,
  REPORT_FILE_ACCEPT,
} from '../shared/files';
import { Button } from './Button';
import { FileIcon } from './FileIcon';

interface FilePickerProps {
  label: string;
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
}

/** Choose or drop files, and see the ones chosen. Refuses what the server refuses. */
export function FilePicker({
  label,
  files,
  onChange,
  disabled = false,
}: FilePickerProps): React.ReactElement {
  const { t } = useTranslation();
  const inputId = useId();
  const add = (added: Iterable<File>) => onChange(addReportFiles(files, added));

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-bold text-on-surface">{label}</span>

      <label
        htmlFor={inputId}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          if (!disabled) add(event.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-lg p-5 flex flex-col items-center gap-1.5 text-center transition-colors focus-within:border-primary-container ${
          disabled
            ? 'cursor-not-allowed opacity-60'
            : 'cursor-pointer hover:border-primary-container'
        } ${
          files.length > 0
            ? 'border-primary-container bg-surface'
            : 'border-surface-container-highest bg-surface-container-low/40'
        }`}
      >
        <input
          id={inputId}
          type="file"
          multiple
          disabled={disabled}
          accept={REPORT_FILE_ACCEPT}
          onChange={(event) => {
            add(event.target.files ?? []);
            // So that the same file can be chosen again after removing it.
            event.target.value = '';
          }}
          className="sr-only"
        />
        <span className="w-10 h-10 rounded-lg bg-surface-container-low text-primary-container flex items-center justify-center">
          <CloudArrowUp size={22} weight="duotone" />
        </span>
        <span className="text-xs text-outline">
          <span className="font-bold text-primary-container">
            {t('drive:files.choose')}
          </span>{' '}
          {t('drive:files.orDrop')}
        </span>
        <span className="text-[10px] text-outline">
          {t('drive:files.accepted', {
            max: REPORT_UPLOAD.MAX_FILE_MB,
            count: REPORT_UPLOAD.MAX_FILES,
          })}
        </span>
      </label>

      {files.length > 0 && (
        <ul className="flex flex-col gap-1.5 max-h-40 overflow-y-auto mt-2">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${index}`}
              className="bg-white rounded-lg border border-surface-container-highest p-2.5 flex items-center justify-between gap-3 shadow-2xs"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <FileIcon filename={file.name} size={24} />
                <span className="flex flex-col min-w-0">
                  <span className="font-bold text-xs text-on-surface truncate">
                    {file.name}
                  </span>
                  <span className="text-[10px] text-outline">
                    {formatFileSize(file.size)}
                  </span>
                </span>
              </span>
              <Button
                variant="custom"
                disabled={disabled}
                onClick={() => onChange(files.filter((_, i) => i !== index))}
                aria-label={t('drive:files.remove', { name: file.name })}
                className="w-6 h-6 rounded-md bg-surface-container-low hover:bg-error-container text-outline hover:text-error flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X size={12} />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
