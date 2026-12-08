import { useTranslation } from '@jrs/client-core';
import type { IActivityReport } from '@jrs/shared';
import { ArrowSquareOut, Trash, WarningCircle } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';
import { formatDate } from '../../../../shared/dates';
import { getFileIcon } from './report-upload.utils';

interface ExistingReportsSectionProps {
  reports: IActivityReport[];
  isPrivileged: boolean;
  reportToDelete: IActivityReport | null;
  onRequestDelete: (report: IActivityReport) => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  isDeleting: boolean;
}

export const ExistingReportsSection: React.FC<ExistingReportsSectionProps> = ({
  reports,
  isPrivileged,
  reportToDelete,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  isDeleting,
}) => {
  const { t } = useTranslation(['activities', 'common']);

  if (reports.length === 0) return null;

  return (
    <div className="p-6 bg-surface-container-low/50 border-b border-surface-container-highest flex flex-col gap-3">
      <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
        {t('activities:reportsModal.syncedReports', {
          count: reports.length,
          defaultValue: `Currently Synced Reports (${reports.length})`,
        })}
      </span>

      <div className="flex flex-col gap-2.5 max-h-52 overflow-y-auto pr-1">
        {reports.map((rep) => (
          <div
            key={rep.fileId}
            className="bg-white rounded-lg border border-surface-container-highest p-3 flex items-center justify-between gap-3 shadow-2xs hover:border-primary-container/40 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-md bg-surface-container-low flex items-center justify-center shrink-0">
                {getFileIcon(rep.filename)}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-xs text-on-surface truncate">
                  {rep.filename}
                </span>
                <span className="text-[10px] text-outline">
                  {rep.uploadedByName || 'Coordinator'} ·{' '}
                  {rep.uploadedAt
                    ? formatDate(rep.uploadedAt)
                    : t('activities:reportsModal.recently', 'Recently')}
                  {rep.fileSize && (
                    <> · {(rep.fileSize / 1024 / 1024).toFixed(2)} MB</>
                  )}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {rep.webViewLink && (
                <a
                  href={rep.webViewLink}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest text-on-surface text-[11px] font-bold transition-all flex items-center gap-1"
                  title={t(
                    'activities:reportsModal.openDriveTitle',
                    'Open in Drive',
                  )}
                >
                  <span>{t('activities:reportsModal.openDrive', 'Drive')}</span>
                  <ArrowSquareOut size={11} />
                </a>
              )}
              {isPrivileged && (
                <Button
                  variant="custom"
                  type="button"
                  onClick={() => onRequestDelete(rep)}
                  className="w-7 h-7 rounded-md bg-error-container/50 hover:bg-error-container text-error flex items-center justify-center transition-colors cursor-pointer"
                  title={t(
                    'activities:reportsModal.deleteReport',
                    'Delete this report file',
                  )}
                >
                  <Trash size={13} />
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Custom Confirmation Inline Modal for deleting report file */}
      {reportToDelete && (
        <div className="p-3.5 rounded-lg bg-on-primary-container border border-[#ffb4ab] flex flex-col gap-2 animate-in fade-in duration-150">
          <div className="flex items-center gap-2 text-xs font-bold text-error">
            <WarningCircle size={16} weight="bold" />
            <span>
              {t('activities:reportsModal.deleteConfirmTitle', {
                filename: reportToDelete.filename,
                defaultValue: `Delete "${reportToDelete.filename}"?`,
              })}
            </span>
          </div>
          <p className="text-[11px] text-on-surface-variant">
            {t(
              'activities:reportsModal.deleteConfirmDesc',
              'This file will be permanently removed from Google Drive and unlinked from this activity.',
            )}
          </p>
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              variant="custom"
              type="button"
              onClick={onCancelDelete}
              className="px-3 py-1 rounded-md text-xs font-bold text-on-surface-variant hover:bg-white transition-colors cursor-pointer"
            >
              {t('activities:reportsModal.cancel', 'Cancel')}
            </Button>
            <Button
              variant="danger"
              size="md"
              type="button"
              onClick={onConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting
                ? t('activities:reportsModal.deleting', 'Deleting...')
                : t('activities:reportsModal.confirmDelete', 'Confirm Delete')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
