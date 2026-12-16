import { useHttp, useTranslation } from '@jrs/client-core';
import { ArrowsClockwise, DownloadSimple, Eye, X } from '@phosphor-icons/react';
import type React from 'react';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { FileIcon } from '../../../components/FileIcon';
import { formatDate } from '../../../shared/dates';
import {
  formatFileSize,
  getFileExtension,
  getFileKind,
} from '../../../shared/files';

const PdfViewer = lazy(() =>
  import('./PdfViewer').then((module) => ({ default: module.PdfViewer })),
);

interface IDriveFilePreview {
  fileId: string;
  filename: string;
  mimeType?: string;
  fileSize?: number;
  uploadedAt?: string;
  uploadedByName?: string;
}

interface DriveFilePreviewModalProps {
  onClose: () => void;
  file: IDriveFilePreview;
}

export const DriveFilePreviewModal: React.FC<DriveFilePreviewModalProps> = ({
  onClose,
  file,
}) => {
  const [isLoading, setIsLoading] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [streamUrl, setStreamUrl] = useState<string>();
  const { t } = useTranslation('activities');
  const http = useHttp();

  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const handlePdfLoaded = useCallback(() => setIsLoading(false), []);
  const handlePdfError = useCallback(() => {
    setIsLoading(false);
    setHasError(true);
  }, []);

  const kind = getFileKind(file.filename, file.mimeType);
  const isPdf = kind === 'PDF';
  const isImage = kind === 'IMAGE';
  const extension = getFileExtension(file.filename).toUpperCase();

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt asks for the file again.
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | undefined;
    setHasError(false);
    setIsLoading(true);
    setStreamUrl(undefined);
    void http
      .get<Blob>(
        `/activities/report/drive-file/${encodeURIComponent(file.fileId)}/stream`,
        { responseType: 'blob', timeout: 60000, skipToast: true },
      )
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setStreamUrl(objectUrl);
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setHasError(true);
        setIsLoading(false);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file.fileId, http, attempt]);

  const handleDownload = () => {
    if (!streamUrl) return;
    const anchor = document.createElement('a');
    anchor.href = streamUrl;
    anchor.download = file.filename;
    anchor.click();
  };

  const displayBadge = isPdf
    ? t('drive:formats.pdf')
    : isImage
      ? t('drive:formats.image')
      : t('activities:preview.fileType', { type: extension });

  return (
    <AppModal
      isOpen
      onClose={onClose}
      closeOnEscape
      aria-label={file.filename}
      overlayClassName="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/75 p-3 sm:p-6 backdrop-blur-xs animate-in fade-in duration-150"
      panelClassName={`bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden transition-all duration-200 ${
        isFullscreen
          ? 'w-full h-full rounded-none'
          : 'w-full max-w-5xl h-[88vh] max-h-[920px]'
      }`}
    >
      {/* Header Bar */}
      <div className="px-5 py-4 border-b border-surface-container-highest bg-white flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-surface-container-low border border-surface-container-highest flex items-center justify-center shrink-0">
            <FileIcon filename={file.filename} mimeType={file.mimeType} />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-on-surface truncate">
                {file.filename}
              </h3>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-surface-container-low text-primary-container border border-peach-container shrink-0">
                {displayBadge}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-outline mt-0.5">
              {file.fileSize && <span>{formatFileSize(file.fileSize)}</span>}
              {file.uploadedByName && (
                <>
                  <span>•</span>
                  <span>
                    {t('activities:preview.archivedBy', {
                      name: file.uploadedByName,
                    })}
                  </span>
                </>
              )}
              {file.uploadedAt && (
                <>
                  <span>•</span>
                  <span>{formatDate(file.uploadedAt)}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="custom"
            type="button"
            onClick={handleDownload}
            disabled={!streamUrl}
            className="px-3 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container border border-surface-container-highest text-on-surface text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            title={t('activities:preview.downloadTitle')}
          >
            <DownloadSimple size={14} weight="bold" />
            <span className="hidden sm:inline">
              {t('activities:preview.download')}
            </span>
          </Button>

          <Button
            variant="custom"
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-2 rounded-lg bg-surface-container-low hover:bg-surface-container border border-surface-container-highest text-on-surface-variant transition-colors cursor-pointer hidden md:flex items-center justify-center"
            title={t(
              isFullscreen
                ? 'activities:preview.exitFullscreen'
                : 'activities:preview.fullscreen',
            )}
          >
            <Eye size={15} weight="bold" />
          </Button>

          <Button
            variant="custom"
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-surface-container-highest text-outline hover:text-on-surface hover:bg-surface-container-low transition-colors flex items-center justify-center cursor-pointer ml-1"
            title={t('activities:preview.closeTitle')}
          >
            <X size={16} weight="bold" />
          </Button>
        </div>
      </div>

      {/* Ambient Webview Note */}
      <div className="px-4 py-2 bg-surface-container-low border-b border-surface-container-highest flex items-center justify-between gap-3 text-[11px] text-outline">
        <div className="flex items-center gap-1.5 truncate">
          <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary" />
          <span className="truncate">
            {t('activities:preview.privateNote')}
          </span>
        </div>

        <Button
          variant="custom"
          type="button"
          onClick={() =>
            streamUrl && window.open(streamUrl, '_blank', 'noopener,noreferrer')
          }
          className="text-primary-container font-bold hover:underline cursor-pointer shrink-0"
        >
          {t('activities:preview.openInChrome')}
        </Button>
      </div>

      {/* Preview Frame Container */}
      <div className="relative flex-1 w-full bg-[#f8f5f2] overflow-hidden flex items-center justify-center">
        {isLoading && !hasError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface/90 z-10 gap-3">
            <div className="w-8 h-8 rounded-full border-3 border-primary-container border-t-transparent animate-spin" />
            <p className="text-xs font-semibold text-outline">
              {t('activities:preview.streaming')}
            </p>
          </div>
        )}

        {/* 1. Native Image Viewer */}
        {isImage && streamUrl && !hasError ? (
          <div className="w-full h-full p-4 flex items-center justify-center overflow-auto bg-[#1a1715]/95">
            <img
              src={streamUrl}
              alt={file.filename}
              onLoad={() => setIsLoading(false)}
              onError={() => {
                setIsLoading(false);
                setHasError(true);
              }}
              className="max-w-full max-h-full object-contain rounded-xl shadow-2xl"
            />
          </div>
        ) : isPdf && streamUrl && !hasError ? (
          /* 2. Universal Canvas PDF Viewer (works on Linux WebKitGTK, Windows & Mac) */
          <div className="w-full h-full">
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-sm text-outline">
                  {t('activities:preview.streaming')}
                </div>
              }
            >
              <PdfViewer
                url={streamUrl}
                onLoaded={handlePdfLoaded}
                onError={handlePdfError}
              />
            </Suspense>
          </div>
        ) : (
          /* 3. Document Card with Quick Launch Actions */
          <div className="p-8 max-w-md w-full flex flex-col items-center text-center gap-5 bg-white rounded-xl border border-surface-container-highest shadow-md animate-in zoom-in-95 duration-150">
            <div className="w-16 h-16 rounded-xl bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center">
              <FileIcon
                filename={file.filename}
                mimeType={file.mimeType}
                size={32}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <h4 className="text-base font-bold text-on-surface">
                {file.filename}
              </h4>
              <p className="text-xs text-outline leading-relaxed">
                {hasError
                  ? t('activities:preview.loadError')
                  : t('activities:preview.noPreview', { type: displayBadge })}
              </p>
            </div>

            <Button
              variant="custom"
              type="button"
              onClick={handleDownload}
              disabled={!streamUrl}
              className="w-full py-2.5 px-4 rounded-xl bg-surface-container-low hover:bg-surface-container border border-surface-container-highest text-on-surface text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <DownloadSimple size={16} weight="bold" />
              <span>{t('activities:preview.downloadFile')}</span>
            </Button>

            {hasError && (
              <Button
                variant="custom"
                type="button"
                onClick={() => setAttempt((count) => count + 1)}
                className="text-xs text-outline hover:text-on-surface flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowsClockwise size={14} />
                <span>{t('activities:preview.retry')}</span>
              </Button>
            )}
          </div>
        )}
      </div>
    </AppModal>
  );
};
