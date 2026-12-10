import { useTranslation } from '@jrs/client-core';
import type { IActivityReport } from '@jrs/shared';
import {
  ArrowSquareOut,
  Clock,
  Eye,
  FileDoc,
  FilePdf,
  FileText,
  HardDrives,
  Plus,
  Trash,
} from '@phosphor-icons/react';
import { openUrl } from '@tauri-apps/plugin-opener';
import type React from 'react';
import emptyDriveJpg from '../../../../assets/illustrations/empty-drive.jpg';
import { EmptyState } from '../../../../components';
import { Button } from '../../../../components/Button';
import { formatDate } from '../../../../shared/dates';

interface ActivityReportsTabProps {
  reports: IActivityReport[];
  isPrivileged: boolean;
  onUploadReport: () => void;
  onDeleteReport: (report: IActivityReport) => void;
  onPreviewFile: (report: IActivityReport) => void;
}

const getFileIcon = (filename: string) => {
  const ext = filename.split('.').pop()?.toLowerCase();
  if (ext === 'pdf')
    return <FilePdf size={28} className="text-error" weight="fill" />;
  if (ext === 'doc' || ext === 'docx')
    return <FileDoc size={28} className="text-[#0284c7]" weight="fill" />;
  return (
    <FileText size={28} className="text-primary-container" weight="fill" />
  );
};

export const ActivityReportsTab: React.FC<ActivityReportsTabProps> = ({
  reports,
  isPrivileged,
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
                defaultValue: `Google Drive Activity Reports (${reports.length})`,
              })}
            </h3>
            <p className="text-xs text-outline">
              {t(
                'activities:detail.reportsTab.subtitle',
                'Archived activity minutes, attendance summaries, photos, and documents.',
              )}
            </p>
          </div>
        </div>

        {isPrivileged && (
          <Button
            variant="custom"
            type="button"
            onClick={() => onUploadReport()}
            className="px-4 py-2.5 rounded-md bg-primary-container hover:bg-brand-primary-hover text-xs font-bold text-white transition-all flex items-center gap-2 shadow-2xs cursor-pointer self-start sm:self-auto"
          >
            <Plus size={15} weight="bold" />
            <span>
              {reports.length > 0
                ? t(
                    'activities:detail.reportsTab.uploadMore',
                    'Upload More Reports',
                  )
                : t(
                    'activities:detail.reportsTab.uploadReports',
                    'Upload Reports',
                  )}
            </span>
          </Button>
        )}
      </div>

      {reports.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-lg bg-surface-container-low/60 border border-surface-container-highest flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-white border border-surface-container-highest text-primary-container flex items-center justify-center font-bold text-xs">
              {reports.length}
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
                {t(
                  'activities:detail.reportsTab.totalDocuments',
                  'Total Documents',
                )}
              </span>
              <span className="text-xs font-semibold text-on-surface">
                {t('activities:detail.reportsTab.filesArchived', {
                  count: reports.length,
                  defaultValue: `${reports.length} files archived`,
                })}
              </span>
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-surface-container-low/60 border border-surface-container-highest flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-white border border-surface-container-highest text-primary-container flex items-center justify-center font-bold text-xs">
              MB
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
                {t('activities:detail.reportsTab.totalSize', 'Total Size')}
              </span>
              <span className="text-xs font-semibold text-on-surface">
                {t('activities:detail.reportsTab.mbStored', {
                  size: (
                    reports.reduce((acc, r) => acc + (r.fileSize || 0), 0) /
                    (1024 * 1024)
                  ).toFixed(2),
                  defaultValue: `${(reports.reduce((acc, r) => acc + (r.fileSize || 0), 0) / (1024 * 1024)).toFixed(2)} MB stored`,
                })}
              </span>
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-surface-container-low/60 border border-surface-container-highest flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-white border border-surface-container-highest text-primary-container flex items-center justify-center">
              <Clock size={16} weight="bold" />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-outline uppercase tracking-wider">
                {t(
                  'activities:detail.reportsTab.latestUpload',
                  'Latest Upload',
                )}
              </span>
              <span className="text-xs font-semibold text-on-surface">
                {reports[reports.length - 1]?.uploadedAt
                  ? formatDate(reports[reports.length - 1].uploadedAt)
                  : t('activities:detail.reportsTab.recently', 'Recently')}
              </span>
            </div>
          </div>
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
                    {getFileIcon(rep.filename)}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isPrivileged && (
                      <Button
                        variant="custom"
                        type="button"
                        onClick={() => onDeleteReport(rep)}
                        className="p-1.5 rounded-md text-error/70 hover:text-error hover:bg-error-container/40 transition-colors cursor-pointer"
                        title={t(
                          'activities:detail.reportsTab.deleteTooltip',
                          'Delete this report from Google Drive',
                        )}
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
                        t(
                          'activities:detail.reportsTab.coordinatorFallback',
                          'Coordinator',
                        )}
                    </span>
                    <span>•</span>
                    <span>
                      {rep.uploadedAt
                        ? formatDate(rep.uploadedAt)
                        : t(
                            'activities:detail.reportsTab.recently',
                            'Recently',
                          )}
                    </span>
                    {rep.fileSize && (
                      <>
                        <span>•</span>
                        <span>
                          {(rep.fileSize / 1024 / 1024).toFixed(2)} MB
                        </span>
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
                  variant="custom"
                  type="button"
                  onClick={() => onPreviewFile(rep)}
                  className="h-9 flex-1 px-3.5 rounded-sm bg-primary-container hover:bg-[#9c421f] text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <Eye size={15} weight="bold" />
                  <span>
                    {t(
                      'activities:detail.reportsTab.previewFile',
                      'Preview File',
                    )}
                  </span>
                </Button>
                {rep.webViewLink && (
                  <Button
                    variant="custom"
                    type="button"
                    onClick={() => {
                      const target = rep.webViewLink;
                      if (!target) return;
                      openUrl(target).catch(() => {
                        window.open(target, '_blank', 'noopener,noreferrer');
                      });
                    }}
                    className="h-9 w-9 rounded-sm bg-surface-container-low hover:bg-surface-container border border-surface-container-highest text-on-surface transition-all flex items-center justify-center shadow-2xs cursor-pointer"
                    title={t(
                      'activities:detail.reportsTab.openInDriveTooltip',
                      'Open in Google Drive (External Browser)',
                    )}
                  >
                    <ArrowSquareOut size={16} />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          size="sm"
          imageSrc={emptyDriveJpg}
          imageAlt="No reports attached"
          title={t(
            'activities:detail.reportsTab.noReportsTitle',
            'No Reports Attached Yet',
          )}
          description={t(
            'activities:detail.reportsTab.noReportsDesc',
            'No session minutes or reports attached yet.',
          )}
          primaryAction={
            isPrivileged
              ? {
                  label: t(
                    'activities:detail.reportsTab.uploadActivityReports',
                    'Upload Activity Reports',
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
