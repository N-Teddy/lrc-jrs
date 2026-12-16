import { useTranslation } from '@jrs/client-core';
import type { IActivity } from '@jrs/shared';
import {
  ArrowCounterClockwise,
  ClockCounterClockwise,
  Eye,
  PencilSimple,
  Trash,
  XCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import { RowActionMenu } from '../../../components/RowActionMenu';
import type { ActivityActions } from '../hooks/use-activity-actions';

interface ActivityActionMenuProps {
  activity: IActivity;
  actions: ActivityActions;
  onViewDetails: (activity: IActivity) => void;
  onViewHistory: (activity: IActivity) => void;
}

export const ActivityActionMenu: React.FC<ActivityActionMenuProps> = ({
  activity,
  actions,
  onViewDetails,
  onViewHistory,
}) => {
  const { t } = useTranslation();
  const { canEdit, canCancel, canRestore, canDelete } =
    actions.permissionsFor(activity);

  return (
    <RowActionMenu
      items={[
        {
          label: t('activities:card.details'),
          icon: Eye,
          onClick: () => onViewDetails(activity),
        },
        canEdit && {
          label: t('activities:editOrReschedule'),
          icon: PencilSimple,
          onClick: () => actions.edit(activity),
        },
        canCancel && {
          label: t('activities:detail.cancelActivity'),
          icon: XCircle,
          tone: 'danger',
          onClick: () => actions.cancel(activity),
        },
        canRestore && {
          label: t('activities:detail.restoreActivity'),
          icon: ArrowCounterClockwise,
          tone: 'positive',
          onClick: () => actions.restore(activity),
        },
        {
          label: t('activities:card.viewHistory', {
            count: activity.changeHistory?.length ?? 0,
          }),
          icon: ClockCounterClockwise,
          onClick: () => onViewHistory(activity),
        },
        canDelete && {
          label: t('activities:actions.delete'),
          icon: Trash,
          tone: 'danger',
          onClick: () => actions.remove(activity),
        },
      ]}
    />
  );
};
