import {
  ArrowCounterClockwise,
  ArrowSquareOut,
  CalendarBlank,
  Eye,
  Folder,
  FolderOpen,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react';
import type React from 'react';
import Skeleton from 'react-loading-skeleton';
import emptyDriveImg from '../../../../assets/illustrations/empty-drive.jpg';
import { AppSkeletonTheme, EmptyState } from '../../../../components';
import { Button } from '../../../../components/Button';
import { FileTypeFilter, ViewMode } from '../../../../constants/enums';
import { formatDate } from '../../../../shared/dates';
import type { DriveExplorerState } from '../../hooks/use-drive-explorer';
import {
  formatFileSize,
  getFileIconConfig,
} from '../../utils/drive-explorer.utils';

interface FilesDisplayProps {
  explorer: DriveExplorerState;
}

export const FilesDisplay: React.FC<FilesDisplayProps> = ({ explorer }) => {
  const {
    t,
    isPrivileged,
    searchTerm,
    setSearchTerm,
    fileTypeFilter,
    setFileTypeFilter,
    viewMode,
    isDriveFilesLoading,
    folderMap,
    directSubfolders,
    filteredReports,
    setDeleteFileTarget,
    handlePreview,
    handleOpenLink,
    handleOpenUploadModal,
  } = explorer;

  return (
    <>
      {/* Files Display (Grid or Table) */}
      {isDriveFilesLoading ? (
        <AppSkeletonTheme>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} height={140} borderRadius={12} />
            ))}
          </div>
        </AppSkeletonTheme>
      ) : filteredReports.length === 0 ? (
        searchTerm || fileTypeFilter !== FileTypeFilter.All ? (
          <EmptyState
            size="lg"
            imageSrc={emptyDriveImg}
            imageAlt="No documents match filters"
            title={t(
              'drive:noMatchTitle',
              'No documents matched your criteria',
            )}
            description="Try adjusting your search terms or filters."
            primaryAction={{
              label: 'Reset Filters',
              icon: <ArrowCounterClockwise size={15} weight="bold" />,
              onClick: () => {
                setSearchTerm('');
                setFileTypeFilter(FileTypeFilter.All);
              },
            }}
          />
        ) : directSubfolders.length > 0 ? (
          /* Inline friendly empty note when subfolders are present */
          <div className="bg-white rounded-xl border border-surface-container-highest p-8 text-center flex flex-col items-center justify-center gap-2">
            <div className="w-10 h-10 rounded-full bg-surface-container-low text-outline flex items-center justify-center">
              <FolderOpen size={22} weight="duotone" />
            </div>
            <h4 className="text-xs font-bold text-on-surface">
              {t('drive:noDirectFiles', 'No documents directly in this folder')}
            </h4>
            <p className="text-[11px] text-outline max-w-sm">
              {t(
                'drive:noDirectFilesDesc',
                'Navigate into one of the subfolders above to view its files, or upload a document here.',
              )}
            </p>
            {isPrivileged && (
              <Button
                variant="custom"
                type="button"
                onClick={() => handleOpenUploadModal()}
                className="mt-2 h-8 px-3.5 rounded-lg bg-primary-container hover:bg-brand-primary-hover text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <UploadSimple size={14} weight="bold" />
                <span>{t('drive:uploadHere', 'Upload Document Here')}</span>
              </Button>
            )}
          </div>
        ) : (
          /* Full EmptyState when folder has no subfolders and no files */
          <EmptyState
            size="lg"
            imageSrc={emptyDriveImg}
            imageAlt="No documents found"
            title={t('drive:emptyFolder', 'This folder is currently empty')}
            description={t(
              'drive:emptyFolderDesc',
              'Upload documents or notes to populate this folder.',
            )}
            primaryAction={
              isPrivileged
                ? {
                    label: t('drive:uploadDocuments', 'Upload Documents'),
                    icon: <UploadSimple size={15} weight="bold" />,
                    onClick: () => handleOpenUploadModal(),
                  }
                : undefined
            }
          />
        )
      ) : viewMode === ViewMode.Grid ? (
        /* Mode 1: Grid Cards View */
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredReports.map((report) => {
            const config = getFileIconConfig(report.filename);
            const IconComponent = config.icon;
            const folderName = report.folderId
              ? folderMap.get(report.folderId)
              : undefined;

            return (
              <div
                key={report.fileId}
                className="bg-white rounded-xl border border-surface-container-highest hover:border-peach-border-strong hover:shadow-md transition-all p-4 flex flex-col justify-between gap-3 group"
              >
                {/* Top Row: File Icon Badge + Size + Extension */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg ${config.bg} ${config.border} border ${config.color} flex items-center justify-center shrink-0`}
                    >
                      <IconComponent size={20} weight="duotone" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span
                        onClick={() => handlePreview(report)}
                        className="text-xs font-bold text-on-surface group-hover:text-primary-container transition-colors truncate cursor-pointer"
                        title={report.filename}
                      >
                        {report.filename}
                      </span>
                      <span className="text-[11px] text-outline">
                        {formatFileSize(report.fileSize)}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-black px-1.5 py-0.5 rounded ${config.bg} ${config.color} shrink-0`}
                  >
                    {config.badge}
                  </span>
                </div>

                {/* Middle: Folder & Activity Tags */}
                <div className="flex flex-col gap-1.5 text-[11px]">
                  {folderName && (
                    <div className="flex items-center gap-1.5 text-on-surface-variant bg-surface-container-low px-2 py-1 rounded-md w-fit max-w-full">
                      <Folder
                        size={12}
                        className="text-primary-container shrink-0"
                      />
                      <span className="truncate">{folderName}</span>
                    </div>
                  )}

                  {report.activityTitle && (
                    <div className="flex items-center gap-1 text-outline truncate">
                      <CalendarBlank size={12} className="shrink-0" />
                      <span className="truncate">{report.activityTitle}</span>
                    </div>
                  )}

                  {report.summary && (
                    <p className="text-outline line-clamp-2 italic text-[11px] mt-0.5">
                      "{report.summary}"
                    </p>
                  )}
                </div>

                {/* Bottom Row: Date & Actions */}
                <div className="pt-2.5 border-t border-surface-container flex items-center justify-between text-xs">
                  <span className="text-[11px] text-outline">
                    {report.uploadedAt
                      ? formatDate(report.uploadedAt, { locale: 'en-GB' })
                      : '—'}
                  </span>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="custom"
                      type="button"
                      onClick={() => handlePreview(report)}
                      className="p-1.5 rounded-md hover:bg-surface-container-low text-outline hover:text-primary-container transition-colors cursor-pointer"
                      title={t('drive:previewDocTitle', 'Preview document')}
                    >
                      <Eye size={16} weight="bold" />
                    </Button>

                    {report.webViewLink && (
                      <Button
                        variant="custom"
                        type="button"
                        onClick={() => {
                          if (report.webViewLink) {
                            handleOpenLink(report.webViewLink);
                          }
                        }}
                        className="p-1.5 rounded-md hover:bg-surface-container-low text-outline hover:text-primary-container transition-colors cursor-pointer"
                        title={t(
                          'drive:openInDriveTitle',
                          'Open in Google Drive',
                        )}
                      >
                        <ArrowSquareOut size={16} weight="bold" />
                      </Button>
                    )}

                    {isPrivileged && (
                      <Button
                        variant="custom"
                        type="button"
                        onClick={() => setDeleteFileTarget(report)}
                        className="p-1.5 rounded-md hover:bg-error-container/50 text-outline hover:text-error transition-colors cursor-pointer"
                        title={t('drive:deleteDocTitle', 'Delete document')}
                      >
                        <Trash size={16} weight="bold" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Mode 2: Table List View */
        <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-surface-container-highest text-[11px] font-bold text-outline uppercase tracking-wider">
                <th className="py-3 px-4">
                  {t('drive:colDocument', 'Document')}
                </th>
                <th className="py-3 px-3">
                  {t('drive:colLocation', 'Location')}
                </th>
                <th className="py-3 px-3">{t('drive:colSize', 'Size')}</th>
                <th className="py-3 px-3">
                  {t('drive:colUploaded', 'Uploaded')}
                </th>
                <th className="py-3 px-4 text-right">
                  {t('drive:colActions', 'Actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container text-xs">
              {filteredReports.map((report) => {
                const config = getFileIconConfig(report.filename);
                const IconComponent = config.icon;
                const folderName = report.folderId
                  ? folderMap.get(report.folderId)
                  : undefined;

                return (
                  <tr
                    key={report.fileId}
                    className="hover:bg-[#fffbf9] transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <IconComponent
                          size={18}
                          weight="duotone"
                          className={`${config.color} shrink-0`}
                        />
                        <div className="flex flex-col min-w-0">
                          <span
                            onClick={() => handlePreview(report)}
                            className="font-bold text-on-surface hover:text-primary-container transition-colors truncate cursor-pointer"
                            title={report.filename}
                          >
                            {report.filename}
                          </span>
                          {report.activityTitle && (
                            <span className="text-[10px] text-outline truncate">
                              {report.activityTitle}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-surface-container-low text-on-surface-variant border border-surface-container-highest truncate inline-block max-w-[140px]">
                        {folderName || t('drive:rootVault', 'Root Vault')}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-outline font-mono text-[11px]">
                      {formatFileSize(report.fileSize)}
                    </td>

                    <td className="py-3 px-3 text-outline">
                      {report.uploadedAt
                        ? formatDate(report.uploadedAt, { locale: 'en-GB' })
                        : '—'}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="custom"
                          type="button"
                          onClick={() => handlePreview(report)}
                          className="p-1 rounded text-outline hover:text-primary-container"
                          title={t('drive:previewTitle', 'Preview')}
                        >
                          <Eye size={15} />
                        </Button>
                        {report.webViewLink && (
                          <Button
                            variant="custom"
                            type="button"
                            onClick={() => {
                              if (report.webViewLink) {
                                handleOpenLink(report.webViewLink);
                              }
                            }}
                            className="p-1 rounded text-outline hover:text-primary-container"
                            title={t('drive:openLinkTitle', 'Open Link')}
                          >
                            <ArrowSquareOut size={15} />
                          </Button>
                        )}
                        {isPrivileged && (
                          <Button
                            variant="custom"
                            type="button"
                            onClick={() => setDeleteFileTarget(report)}
                            className="p-1 rounded text-outline hover:text-error"
                            title={t('drive:deleteTitle', 'Delete')}
                          >
                            <Trash size={15} />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
};
