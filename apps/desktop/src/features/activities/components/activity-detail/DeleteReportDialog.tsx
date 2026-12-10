import { useTranslation } from '@jrs/client-core';
import type { IActivityReport } from '@jrs/shared';
import { Trash, X } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';

interface DeleteReportDialogProps {
  report: IActivityReport;
  isPending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const DeleteReportDialog: React.FC<DeleteReportDialogProps> = ({
  report,
  isPending,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation();

  return (
    <div className="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-xl border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col">
        <div className="p-6 border-b border-surface-container flex items-start justify-between bg-[#fffbf9]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-error-container border border-[#ffb4ab] text-error flex items-center justify-center shrink-0">
              <Trash size={22} weight="bold" />
            </div>
            <div>
              <h3 className="text-base font-bold text-on-surface">
                {t(
                  'activities:detail.deleteReportModal.title',
                  'Delete Report File',
                )}
              </h3>
              <p className="text-xs text-outline truncate max-w-xs">
                {report.filename}
              </p>
            </div>
          </div>
          <Button
            variant="custom"
            type="button"
            onClick={() => onClose()}
            className="w-8 h-8 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface cursor-pointer"
          >
            <X size={16} />
          </Button>
        </div>

        <div className="p-6 flex flex-col gap-4">
          <p className="text-xs text-on-surface-variant leading-relaxed">
            {t(
              'activities:detail.deleteReportModal.desc',
              'Are you sure you want to permanently delete this report file from Google Drive and remove it from this activity record?',
            )}
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-surface-container">
            <Button
              variant="custom"
              type="button"
              onClick={() => onClose()}
              className="h-10 px-4 rounded-sm bg-white border border-surface-container-highest text-on-surface-variant font-bold text-xs hover:bg-surface-container-low cursor-pointer"
            >
              {t('common:cancel', 'Cancel')}
            </Button>
            <Button
              variant="danger"
              size="md"
              type="button"
              onClick={onConfirm}
              disabled={isPending}
            >
              <Trash size={14} weight="bold" />
              <span>
                {isPending
                  ? t(
                      'activities:detail.deleteReportModal.deleting',
                      'Deleting...',
                    )
                  : t(
                      'activities:detail.deleteReportModal.confirm',
                      'Confirm Delete',
                    )}
              </span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
