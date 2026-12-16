import { useTranslation } from '@jrs/client-core';
import type { IActivityReport } from '@jrs/shared';
import {
  Clock,
  Eye,
  Files,
  HardDrives,
  Plus,
  Trash,
} from '@phosphor-icons/react';
import type React from 'react';
import emptyDriveJpg from '../../../../assets/illustrations/empty-drive.jpg';
import { EmptyState, StatTile } from '../../../../components';
import { Button } from '../../../../components/Button';
import { FileIcon } from '../../../../components/FileIcon';
import { formatDate } from '../../../../shared/dates';
import { formatFileSize } from '../../../../shared/files';

interface ActivityReportsTabProps {
  reports: IActivityReport[];
  canManage: boolean;
  onUploadReport: () => void;
  onDeleteReport: (report: IActivityReport) => void;
  onPreviewFile: (report: IActivityReport) => void;
}

export const ActivityReportsTab: React.FC<ActivityReportsTabProps> = ({
  reports,
  canManage,
  onUploadReport,
  onDeleteReport,
  onPreviewFile,
}) => {
  const { t } = useTranslation();

  return (
    <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs p-6 sm:p-8 flex flex-col gap-6 animate-in fade-in duration-150">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-surface-container pb-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center shrink-0">
            <HardDrives size={24} weight="duotone" />
          </div>
          <div className="flex flex-col">
            <h3 className="text-base font-bold text-on-surface">
              {t('activities:detail.reportsTab.title', {
                count: reports.length,
              })}
            </h3>
            <p className="text-xs text-outline">
              {t('activities:detail.reportsTab.subtitle')}
            </p>
          </div>
        </div>

        {canManage && (
          <Button
            onClick={() => onUploadReport()}
            className="self-start sm:self-auto"
          >
            <Plus size={15} weight="bold" />
            <span>
              {reports.length > 0
                ? t('activities:detail.reportsTab.uploadMore')
                : t('activities:detail.reportsTab.uploadReports')}
            </span>
          </Button>
        )}
      </div>

      {reports.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatTile
            label={t('activities:detail.reportsTab.totalDocuments')}
            value={reports.length}
            icon={Files}
          />
          <StatTile
            label={t('activities:detail.reportsTab.totalSize')}
            value={formatFileSize(
              reports.reduce((sum, report) => sum + (report.fileSize ?? 0), 0),
            )}
            icon={HardDrives}
          />
          <StatTile
            label={t('activities:detail.reportsTab.latestUpload')}
            value={formatDate(reports[reports.length - 1].uploadedAt)}
            icon={Clock}
          />
        </div>
      )}

      {reports.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {reports.map((rep) => (
            <div
              key={rep.fileId}
              className="p-5 rounded-lg bg-white border border-surface-container-highest hover:border-primary-container/40 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between gap-3 group"
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="w-10 h-10 rounded-lg bg-surface-container-low flex items-center justify-center shrink-0 border border-surface-container-highest text-primary-container">
                    <FileIcon filename={rep.filename} />
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {canManage && (
                      <Button
                        variant="ghostDanger"
                        size="icon"
                        onClick={() => onDeleteReport(rep)}
                        title={t('activities:detail.reportsTab.deleteTooltip')}
                      >
                        <Trash size={15} />
                      </Button>
                    )}
                  </div>
                </div>

                <div>
                  <h4
                    className="font-bold text-sm text-on-surface line-clamp-1 group-hover:text-primary-container transition-colors"
                    title={rep.filename}
                  >
                    {rep.filename}
                  </h4>
                  <div className="flex items-center gap-1.5 text-[11px] text-outline flex-wrap mt-1">
                    <span>
                      {rep.uploadedByName ||
                        t('activities:detail.reportsTab.coordinatorFallback')}
                    </span>
                    <span>•</span>
                    <span>
                      {rep.uploadedAt
                        ? formatDate(rep.uploadedAt)
                        : t('activities:detail.reportsTab.recently')}
                    </span>
                    {rep.fileSize && (
                      <>
                        <span>•</span>
                        <span>{formatFileSize(rep.fileSize)}</span>
                      </>
                    )}
                  </div>
                </div>

                {rep.summary && (
                  <div className="p-3 rounded-md bg-surface-container-low/40 border border-surface-container text-xs text-on-surface-variant leading-relaxed line-clamp-2">
                    {rep.summary}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-surface-container">
                <Button
                  size="sm"
                  onClick={() => onPreviewFile(rep)}
                  className="flex-1"
                >
                  <Eye size={15} weight="bold" />
                  <span>{t('activities:detail.reportsTab.previewFile')}</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          size="sm"
          imageSrc={emptyDriveJpg}
          title={t('activities:detail.reportsTab.noReportsTitle')}
          description={t('activities:detail.reportsTab.noReportsDesc')}
          primaryAction={
            canManage
              ? {
                  label: t(
                    'activities:detail.reportsTab.uploadActivityReports',
                  ),
                  onClick: () => onUploadReport(),
                }
              : undefined
          }
        />
      )}
    </div>
  );
};
