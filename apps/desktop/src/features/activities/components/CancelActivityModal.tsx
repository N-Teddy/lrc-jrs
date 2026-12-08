import { useTranslation } from '@jrs/client-core';
import { Warning, X, XCircle } from '@phosphor-icons/react';
import type React from 'react';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';

interface CancelActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  activityTitle?: string;
  isLoading?: boolean;
}

export const CancelActivityModal: React.FC<CancelActivityModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  activityTitle,
  isLoading = false,
}) => {
  const { t } = useTranslation(['activities', 'common']);

  if (!isOpen) return null;

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      closeOnBackdrop={false}
      overlayClassName="fixed inset-0 z-50 bg-text-primary/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
    >
      {/* Header */}
      <div className="px-6 py-5 flex items-start justify-between border-b border-surface-container bg-[#faf8f6]/50 rounded-t-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-error-container border border-peach-border text-error flex items-center justify-center shrink-0 shadow-xs">
            <Warning size={22} weight="fill" />
          </div>
          <div className="flex flex-col">
            <h3 className="text-base font-bold text-on-surface">
              {t('activities:detail.cancelModalTitle', 'Cancel Activity')}
            </h3>
            <p className="text-xs text-outline">
              {t(
                'activities:detail.cancelModalSubtitle',
                'Confirm activity cancellation',
              )}
            </p>
          </div>
        </div>
        <Button
          variant="custom"
          type="button"
          onClick={onClose}
          disabled={isLoading}
          className="w-8 h-8 rounded-md bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-outline hover:text-on-surface transition-colors cursor-pointer disabled:opacity-50"
        >
          <X size={16} />
        </Button>
      </div>

      {/* Body */}
      <div className="p-6 flex flex-col gap-3">
        <p className="text-xs text-on-surface-variant leading-relaxed">
          {t(
            'activities:detail.confirmCancelText',
            'Are you sure you want to cancel this activity? You can undo this cancellation and restore the activity at any time.',
          )}
        </p>
        {activityTitle && (
          <div className="p-3 bg-surface-container-low rounded-lg border border-surface-container-highest text-xs font-bold text-on-surface truncate">
            {activityTitle}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="px-6 py-4 bg-surface-container-low border-t border-surface-container-highest flex items-center justify-end gap-2.5 rounded-b-xl">
        <Button
          variant="outline"
          size="md"
          type="button"
          onClick={onClose}
          disabled={isLoading}
        >
          {t('common:cancel', 'Cancel')}
        </Button>
        <Button
          variant="danger"
          size="md"
          type="button"
          onClick={onConfirm}
          disabled={isLoading}
        >
          {isLoading ? (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
          ) : (
            <XCircle size={15} weight="bold" />
          )}
          <span>
            {t('activities:detail.confirmCancelAction', 'Cancel Activity')}
          </span>
        </Button>
      </div>
    </AppModal>
  );
};
