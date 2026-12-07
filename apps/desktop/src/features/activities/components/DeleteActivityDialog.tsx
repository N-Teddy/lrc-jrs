import { useTranslation } from '@jrs/client-core';
import type { IActivity } from '@jrs/shared';
import { CalendarBlank, Trash, Warning, X } from '@phosphor-icons/react';
import type React from 'react';

interface DeleteActivityDialogProps {
  isOpen: boolean;
  onClose: () => void;
  activity: IActivity | null;
  onConfirmDelete: (id: string) => Promise<void>;
  isDeleting: boolean;
}

export const DeleteActivityDialog: React.FC<DeleteActivityDialogProps> = ({
  isOpen,
  onClose,
  activity,
  onConfirmDelete,
  isDeleting,
}) => {
  const { t } = useTranslation();

  if (!isOpen || !activity) return null;

  const handleDelete = async () => {
    await onConfirmDelete(activity.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-text-primary/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-md my-auto bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 flex items-start justify-between border-b border-surface-container bg-[#faf8f6]/50 rounded-t-xl">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-error-container border border-peach-border text-error flex items-center justify-center shrink-0 shadow-xs">
              <Warning size={22} weight="fill" />
            </div>
            <div className="flex flex-col">
              <h3 className="text-base font-bold text-on-surface">
                {t('activities:deleteConfirmTitle')}
              </h3>
              <p className="text-xs text-outline">
                {t(
                  'activities:deleteSubtext',
                  'Permanent removal of activity record',
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-md bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-outline hover:text-on-surface transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 flex flex-col gap-4">
          <p className="text-xs text-on-surface-variant leading-relaxed">
            {t('activities:deleteConfirmMessage')}
          </p>

          {/* Activity Info Card */}
          <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1.5">
            <span className="font-bold text-xs text-on-surface">
              {activity.title}
            </span>
            <div className="flex items-center gap-1.5 text-[11px] text-outline">
              <CalendarBlank
                size={14}
                weight="bold"
                className="text-primary-container"
              />
              <span>
                {new Date(activity.startDate).toLocaleDateString(undefined, {
                  weekday: 'short',
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-surface-container-low border-t border-surface-container-highest flex items-center justify-end gap-2.5 rounded-b-xl">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 rounded-md bg-white border border-surface-container-highest text-xs font-bold text-on-surface-variant hover:bg-surface-container transition-colors cursor-pointer"
          >
            {t('common:cancel')}
          </button>

          <button
            type="button"
            onClick={handleDelete}
            disabled={isDeleting}
            className="px-4 py-2 rounded-md bg-error hover:bg-on-error-container text-white text-xs font-bold shadow-xs active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer flex items-center gap-2"
          >
            {isDeleting ? (
              <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              <Trash size={15} weight="bold" />
            )}
            <span>{t('activities:deleteActivity', 'Delete Activity')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
