import { useTranslation } from '@jrs/client-core';
import type { IActivity } from '@jrs/shared';
import { CalendarBlank } from '@phosphor-icons/react';
import type React from 'react';
import { ConfirmDestructiveDialog } from '../../../components/ConfirmDestructiveDialog';
import { formatDate } from '../../../shared/dates';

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

  if (!activity) return null;

  return (
    <ConfirmDestructiveDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={() => onConfirmDelete(activity.id)}
      isConfirming={isDeleting}
      title={t('activities:deleteConfirmTitle')}
      subtitle={t(
        'activities:deleteSubtext',
        'Permanent removal of activity record',
      )}
      message={t('activities:deleteConfirmMessage')}
      confirmLabel={t('activities:deleteActivity', 'Delete Activity')}
    >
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
            {formatDate(activity.startDate, {
              weekday: 'short',
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })}
          </span>
        </div>
      </div>
    </ConfirmDestructiveDialog>
  );
};
