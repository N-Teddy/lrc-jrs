import {
  type IDriveFolderOption,
  toast,
  useAuth,
  useDriveFoldersQuery,
  useTranslation,
  useUploadActivityReportMutation,
} from '@jrs/client-core';
import type { IActivity, IActivityReport } from '@jrs/shared';
import { Folder, HardDrives, UploadSimple } from '@phosphor-icons/react';
import type React from 'react';
import { useId, useRef, useState } from 'react';
import { CustomSelect } from '../../../components';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { FilePicker } from '../../../components/FilePicker';
import { ModalHeader } from '../../../components/ModalHeader';
import { Textarea } from '../../../components/Textarea';
import { useSubmitOnce } from '../../../hooks/use-submit-once';
import { canAddToDriveFolder } from '../../drive/utils/drive-permissions.utils';
import {
  createFolderTree,
  folderSelectOptions,
} from '../../drive/utils/folder-tree';
import { DeleteReportDialog } from './activity-detail/DeleteReportDialog';
import { ExistingReportsSection } from './activity-report-upload/ExistingReportsSection';
import { pickDefaultReportFolderId } from './activity-report-upload/report-upload.utils';

interface ActivityReportUploadModalProps {
  onClose: () => void;
  activity: IActivity;
  canManage: boolean;
}

export const ActivityReportUploadModal: React.FC<
  ActivityReportUploadModalProps
> = ({ onClose, activity, canManage }) => {
  const { t } = useTranslation(['activities', 'common']);

  const titleId = useId();
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [summary, setSummary] = useState(activity.report?.summary || '');
  const [chosenFolderId, setChosenFolderId] = useState<string>();
  const [reportToDelete, setReportToDelete] = useState<IActivityReport | null>(
    null,
  );
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const uploadIdRef = useRef<string | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);

  const uploadMutation = useUploadActivityReportMutation();
  // The same upload ID protects the server; this protects the button.
  const submit = useSubmitOnce();
  const { user } = useAuth();
  const { data: folders, isLoading: isFoldersLoading } = useDriveFoldersQuery();
  const canAddTo = (folder: IDriveFolderOption) =>
    canAddToDriveFolder(user, folder);

  const existingReports: IActivityReport[] =
    activity.reports && activity.reports.length > 0
      ? activity.reports
      : activity.report?.fileId
        ? [activity.report]
        : [];

  const folderId =
    chosenFolderId ??
    pickDefaultReportFolderId(folders?.filter(canAddTo), activity) ??
    '';

  const handleClose = () => {
    if (uploadMutation.isPending) {
      uploadAbortRef.current?.abort();
      return;
    }
    onClose();
  };

  /** Escape never drops chosen files or notes, nor stops an upload. */
  const handleEscape = () => {
    const hasUnsavedWork =
      selectedFiles.length > 0 || summary !== (activity.report?.summary || '');
    if (!submit.isRunning && !hasUnsavedWork) onClose();
  };

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    void submit.run(upload);
  };

  const upload = async () => {
    let controller: AbortController | null = null;
    try {
      const formData = new FormData();
      for (const file of selectedFiles) {
        formData.append('files', file);
      }
      if (summary.trim()) {
        formData.append('summary', summary.trim());
      }
      if (folderId) {
        formData.append('folderId', folderId);
      }

      const uploadId = uploadIdRef.current ?? crypto.randomUUID();
      uploadIdRef.current = uploadId;
      controller = new AbortController();
      uploadAbortRef.current = controller;
      setUploadProgress(0);

      await uploadMutation.mutateAsync({
        activityId: activity.id,
        formData,
        uploadId,
        signal: controller.signal,
        onUploadProgress: (event) => {
          setUploadProgress(
            event.total
              ? Math.min(100, Math.round((event.loaded / event.total) * 100))
              : null,
          );
        },
      });

      uploadIdRef.current = null;
      setSelectedFiles([]);
      onClose();
    } catch {
      if (controller?.signal.aborted) {
        toast.info(t('activities:reportsModal.uploadCancelled'));
      }
    } finally {
      uploadAbortRef.current = null;
      setUploadProgress(null);
    }
  };

  return (
    <>
      <AppModal
        isOpen
        onClose={handleEscape}
        closeOnBackdrop={false}
        closeOnEscape
        aria-labelledby={titleId}
        overlayClassName="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
        panelClassName="w-full max-w-[620px] max-h-[90vh] bg-white rounded-xl border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col"
      >
        <ModalHeader
          icon={HardDrives}
          title={t('activities:reportsModal.title')}
          subtitle={`${activity.title} (${activity.town?.name})`}
          titleId={titleId}
          onClose={handleClose}
        />

        <div className="flex-1 overflow-y-auto">
          {/* Existing Reports Section */}
          <ExistingReportsSection
            reports={existingReports}
            canManage={canManage}
            onDelete={setReportToDelete}
          />

          {/* Upload Form */}
          <form onSubmit={handleUpload} className="p-6 flex flex-col gap-4">
            {/* Destination Google Drive Folder Selection */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="activity-report-folder-select"
                className="text-xs font-bold text-on-surface flex items-center justify-between"
              >
                <span className="flex items-center gap-1.5">
                  <Folder
                    size={14}
                    weight="bold"
                    className="text-primary-container"
                  />
                  <span>{t('activities:reportsModal.destFolder')}</span>
                </span>
                {isFoldersLoading && (
                  <span className="text-[10px] text-outline animate-pulse">
                    {t('activities:reportsModal.scanningFolders')}
                  </span>
                )}
              </label>
              <CustomSelect
                id="activity-report-folder-select"
                value={folderId}
                onChange={(val) => {
                  uploadIdRef.current = null;
                  setChosenFolderId(val);
                }}
                disabled={uploadMutation.isPending}
                options={folderSelectOptions(
                  createFolderTree(folders ?? []),
                  t,
                  canAddTo,
                )}
                variant="form"
                size="md"
              />
            </div>

            {/* Multiple File Upload Dropzone */}
            <FilePicker
              label={t(
                existingReports.length > 0
                  ? 'activities:reportsModal.uploadAdditional'
                  : 'activities:reportsModal.selectReportFiles',
              )}
              files={selectedFiles}
              onChange={(files) => {
                uploadIdRef.current = null;
                setSelectedFiles(files);
              }}
              disabled={uploadMutation.isPending}
            />

            {uploadMutation.isPending && (
              <div className="flex flex-col gap-2" role="status">
                <div className="flex justify-between gap-3 text-xs text-on-surface-variant">
                  <span>{t('activities:reportsModal.uploadProgress')}</span>
                  {uploadProgress !== null && <span>{uploadProgress}%</span>}
                </div>
                <progress
                  className="h-2 w-full accent-primary-container"
                  max={100}
                  value={uploadProgress ?? undefined}
                  aria-label={t('activities:reportsModal.uploadProgress')}
                />
              </div>
            )}

            {/* Narrative Summary */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="activity-report-summary-input"
                className="text-xs font-bold text-on-surface"
              >
                {t('activities:reportsModal.sessionNotes')}
              </label>
              <Textarea
                variant="default"
                id="activity-report-summary-input"
                rows={2}
                value={summary}
                disabled={uploadMutation.isPending}
                onChange={(e) => {
                  uploadIdRef.current = null;
                  setSummary(e.target.value);
                }}
                placeholder={t(
                  'activities:reportsModal.sessionNotesPlaceholder',
                )}
                className="px-3.5 py-2.5 bg-surface-container-low/50"
              />
            </div>

            {/* Footer actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="outline" onClick={handleClose}>
                {uploadMutation.isPending
                  ? t('activities:reportsModal.cancelUpload')
                  : t('common:cancel')}
              </Button>
              <Button
                variant="primary"
                size="md"
                type="submit"
                disabled={
                  uploadMutation.isPending || selectedFiles.length === 0
                }
              >
                <UploadSimple size={16} weight="bold" />
                <span>
                  {uploadMutation.isPending
                    ? t('activities:reportsModal.syncing')
                    : selectedFiles.length > 1
                      ? t('activities:reportsModal.uploadMultiple', {
                          count: selectedFiles.length,
                        })
                      : t('activities:reportsModal.uploadSingle')}
                </span>
              </Button>
            </div>
          </form>
        </div>
      </AppModal>
      {reportToDelete && (
        <DeleteReportDialog
          activityId={activity.id}
          report={reportToDelete}
          onClose={() => setReportToDelete(null)}
        />
      )}
    </>
  );
};
