import {
  useDeleteActivityReportMutation,
  useTranslation,
} from '@jrs/client-core';
import type { IActivityReport } from '@jrs/shared';
import type React from 'react';
import { ConfirmDestructiveDialog } from '../../../../components';

interface DeleteReportDialogProps {
  activityId: string;
  report: IActivityReport;
  onClose: () => void;
}

export function DeleteReportDialog({
  activityId,
  report,
  onClose,
}: DeleteReportDialogProps): React.ReactElement {
  const { t } = useTranslation();
  const { mutateAsync: deleteReport, isPending } =
    useDeleteActivityReportMutation();

  return (
    <ConfirmDestructiveDialog
      isOpen
      onClose={onClose}
      onConfirm={async () => {
        await deleteReport({ activityId, fileId: report.fileId });
      }}
      isConfirming={isPending}
      title={t('activities:detail.deleteReportModal.title')}
      message={t('drive:deleteDocConfirmDesc', { name: report.filename })}
      confirmLabel={t('activities:detail.deleteReportModal.confirm')}
      confirmingLabel={t('activities:detail.deleteReportModal.deleting')}
    />
  );
}
