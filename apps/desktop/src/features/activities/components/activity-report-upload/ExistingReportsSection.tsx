import { useTranslation } from '@jrs/client-core';
import type { IActivityReport } from '@jrs/shared';
import { Trash } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';
import { FileIcon } from '../../../../components/FileIcon';
import { formatDate } from '../../../../shared/dates';
import { formatFileSize } from '../../../../shared/files';

interface ExistingReportsSectionProps {
  reports: IActivityReport[];
  canManage: boolean;
  onDelete: (report: IActivityReport) => void;
}

export const ExistingReportsSection: React.FC<ExistingReportsSectionProps> = ({
  reports,
  canManage,
  onDelete,
}) => {
  const { t } = useTranslation(['activities', 'common']);

  if (reports.length === 0) return null;

  return (
    <div className="p-6 bg-surface-container-low/50 border-b border-surface-container-highest flex flex-col gap-3">
      <span className="text-[11px] font-bold text-outline uppercase tracking-wider">
        {t('activities:reportsModal.syncedReports', { count: reports.length })}
      </span>

      <div className="flex flex-col gap-2.5 max-h-52 overflow-y-auto pr-1">
        {reports.map((rep) => (
          <div
            key={rep.fileId}
            className="bg-white rounded-lg border border-surface-container-highest p-3 flex items-center justify-between gap-3 shadow-2xs hover:border-primary-container/40 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-md bg-surface-container-low flex items-center justify-center shrink-0">
                <FileIcon filename={rep.filename} />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-xs text-on-surface truncate">
                  {rep.filename}
                </span>
                <span className="text-[10px] text-outline">
                  {rep.uploadedByName && `${rep.uploadedByName} · `}
                  {rep.uploadedAt
                    ? formatDate(rep.uploadedAt)
                    : t('activities:reportsModal.recently')}
                  {rep.fileSize && <> · {formatFileSize(rep.fileSize)}</>}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {canManage && (
                <Button
                  variant="custom"
                  type="button"
                  onClick={() => onDelete(rep)}
                  className="w-7 h-7 rounded-md bg-error-container/50 hover:bg-error-container text-error flex items-center justify-center transition-colors cursor-pointer"
                  title={t('activities:reportsModal.deleteReport')}
                >
                  <Trash size={13} />
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
