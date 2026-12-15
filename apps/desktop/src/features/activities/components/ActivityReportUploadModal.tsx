import {
  toast,
  useAuth,
  useDeleteActivityReportMutation,
  useDriveFoldersQuery,
  useTranslation,
  useUploadActivityReportMutation,
} from '@jrs/client-core';
import type { IActivity, IActivityReport } from '@jrs/shared';
import { Folder, HardDrives, UploadSimple, X } from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CustomSelect, type SelectOption } from '../../../components';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { Textarea } from '../../../components/Textarea';
import { canAddToDriveFolder } from '../../drive/utils/drive-permissions.utils';
import { ExistingReportsSection } from './activity-report-upload/ExistingReportsSection';
import { ReportFileDropzone } from './activity-report-upload/ReportFileDropzone';
import {
  buildReportFolderOptions,
  pickDefaultReportFolderId,
} from './activity-report-upload/report-upload.utils';

interface ActivityReportUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  activity: IActivity;
  onSuccess?: () => void;
  isPrivileged: boolean;
}

export const ActivityReportUploadModal: React.FC<
  ActivityReportUploadModalProps
> = ({ isOpen, onClose, activity, onSuccess, isPrivileged }) => {
  const { t } = useTranslation(['activities', 'common']);

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [summary, setSummary] = useState(activity.report?.summary || '');
  const [selectedFolderId, setSelectedFolderId] = useState<string>('');
  const [reportToDelete, setReportToDelete] = useState<IActivityReport | null>(
    null,
  );
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const uploadIdRef = useRef<string | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);

  const uploadMutation = useUploadActivityReportMutation();
  const deleteMutation = useDeleteActivityReportMutation();
  const { user } = useAuth();
  const { data: allFolders, isLoading: isFoldersLoading } =
    useDriveFoldersQuery();
  const driveFolders = useMemo(
    () => allFolders?.filter((folder) => canAddToDriveFolder(user, folder)),
    [allFolders, user],
  );

  const existingReports: IActivityReport[] =
    activity.reports && activity.reports.length > 0
      ? activity.reports
      : activity.report?.fileId
        ? [activity.report]
        : [];

  const folderOptions: SelectOption[] = useMemo(
    () => buildReportFolderOptions(driveFolders),
    [driveFolders],
  );

  // Smart folder pre-selection based on activity properties
  useEffect(() => {
    if (driveFolders && driveFolders.length > 0 && !selectedFolderId) {
      const picked = pickDefaultReportFolderId(driveFolders, activity);
      if (picked) {
        setSelectedFolderId(picked);
      }
    }
  }, [driveFolders, activity, selectedFolderId]);

  if (!isOpen) return null;

  const handleFilesAdded = (fileList: FileList | File[]) => {
    if (uploadMutation.isPending) return;
    const added: File[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      if (file.size > 25 * 1024 * 1024) {
        toast.error(
          t('activities:reportsModal.fileTooLarge', {
            name: file.name,
            defaultValue: `"${file.name}" exceeds maximum allowed limit (25 MB)`,
          }),
        );
        return;
      }
      added.push(file);
    }
    uploadIdRef.current = null;
    setSelectedFiles((prev) => [...prev, ...added]);
  };

  const removeSelectedFile = (index: number) => {
    if (uploadMutation.isPending) return;
    uploadIdRef.current = null;
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleClose = () => {
    if (uploadMutation.isPending) {
      uploadAbortRef.current?.abort();
      return;
    }
    onClose();
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      toast.error(
        t(
          'activities:reportsModal.selectAtLeastOne',
          'Please select at least one report file to upload',
        ),
      );
      return;
    }

    let controller: AbortController | null = null;
    try {
      const formData = new FormData();
      for (const file of selectedFiles) {
        formData.append('files', file);
      }
      if (summary.trim()) {
        formData.append('summary', summary.trim());
      }
      if (selectedFolderId) {
        formData.append('folderId', selectedFolderId);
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
      onSuccess?.();
      onClose();
    } catch {
      if (controller?.signal.aborted) {
        toast.info(
          t('activities:reportsModal.uploadCancelled', 'Upload cancelled.'),
        );
      }
    } finally {
      uploadAbortRef.current = null;
      setUploadProgress(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!reportToDelete) return;
    try {
      await deleteMutation.mutateAsync({
        activityId: activity.id,
        fileId: reportToDelete.fileId,
      });
      setReportToDelete(null);
      onSuccess?.();
    } catch {
      // HttpService displays the localized API error.
    }
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={handleClose}
      overlayClassName="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
      panelClassName="w-full max-w-[620px] max-h-[90vh] bg-white rounded-xl border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col"
    >
      {/* Header */}
      <div className="p-6 border-b border-surface-container flex items-start justify-between bg-[#fffbf9]">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center shrink-0">
            <HardDrives size={24} weight="duotone" />
          </div>
          <div>
            <h2 className="text-base font-bold text-on-surface">
              {t(
                'activities:reportsModal.title',
                'Activity Reports & Cloud Archive',
              )}
            </h2>
            <p className="text-xs text-outline mt-0.5 truncate max-w-sm">
              {activity.title} ({activity.town?.name})
            </p>
          </div>
        </div>
        <Button
          variant="custom"
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface cursor-pointer transition-colors"
        >
          <X size={16} />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Existing Reports Section */}
        <ExistingReportsSection
          reports={existingReports}
          isPrivileged={isPrivileged}
          reportToDelete={reportToDelete}
          onRequestDelete={setReportToDelete}
          onCancelDelete={() => setReportToDelete(null)}
          onConfirmDelete={handleConfirmDelete}
          isDeleting={deleteMutation.isPending}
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
                <span>
                  {t(
                    'activities:reportsModal.destFolder',
                    'Destination Google Drive Folder',
                  )}
                </span>
              </span>
              {isFoldersLoading && (
                <span className="text-[10px] text-outline animate-pulse">
                  {t(
                    'activities:reportsModal.scanningFolders',
                    'Scanning folders...',
                  )}
                </span>
              )}
            </label>
            <CustomSelect
              value={selectedFolderId}
              onChange={(val) => {
                uploadIdRef.current = null;
                setSelectedFolderId(val);
              }}
              disabled={uploadMutation.isPending}
              options={folderOptions}
              variant="form"
              size="md"
              placeholder={t(
                'activities:reportsModal.selectFolderPlaceholder',
                'Select Destination Folder...',
              )}
            />
          </div>

          {/* Multiple File Upload Dropzone */}
          <ReportFileDropzone
            selectedFiles={selectedFiles}
            onFilesAdded={handleFilesAdded}
            onRemoveFile={removeSelectedFile}
            hasExistingReports={existingReports.length > 0}
            disabled={uploadMutation.isPending}
          />

          {uploadMutation.isPending && (
            <div className="flex flex-col gap-2" role="status">
              <div className="flex justify-between gap-3 text-xs text-on-surface-variant">
                <span>
                  {t(
                    'activities:reportsModal.uploadProgress',
                    'Uploading reports…',
                  )}
                </span>
                {uploadProgress !== null && <span>{uploadProgress}%</span>}
              </div>
              <progress
                className="h-2 w-full accent-primary-container"
                max={100}
                value={uploadProgress ?? undefined}
                aria-label={t(
                  'activities:reportsModal.uploadProgress',
                  'Uploading reports…',
                )}
              />
            </div>
          )}

          {/* Narrative Summary */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="activity-report-summary-input"
              className="text-xs font-bold text-on-surface"
            >
              {t(
                'activities:reportsModal.sessionNotes',
                'Community Session Notes / Summary (Optional)',
              )}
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
                'Record activity outcomes, key milestones, or notes for these reports...',
              )}
              className="px-3.5 py-2.5 bg-surface-container-low/50"
            />
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              variant="custom"
              type="button"
              onClick={() => {
                if (uploadMutation.isPending) {
                  uploadAbortRef.current?.abort();
                } else {
                  handleClose();
                }
              }}
              className="h-10 px-4 rounded-sm border border-surface-container-highest text-xs font-bold text-on-surface-variant hover:bg-surface-container-low transition-colors cursor-pointer"
            >
              {uploadMutation.isPending
                ? t('activities:reportsModal.cancelUpload', 'Cancel upload')
                : t('common:cancel', 'Cancel')}
            </Button>
            <Button
              variant="primary"
              size="md"
              type="submit"
              disabled={uploadMutation.isPending || selectedFiles.length === 0}
            >
              <UploadSimple size={16} weight="bold" />
              <span>
                {uploadMutation.isPending
                  ? t('activities:reportsModal.syncing', 'Syncing to Drive...')
                  : selectedFiles.length > 1
                    ? t('activities:reportsModal.uploadMultiple', {
                        count: selectedFiles.length,
                        defaultValue: `Upload ${selectedFiles.length} Reports`,
                      })
                    : t(
                        'activities:reportsModal.uploadSingle',
                        'Upload to Google Drive',
                      )}
              </span>
            </Button>
          </div>
        </form>
      </div>
    </AppModal>
  );
};
