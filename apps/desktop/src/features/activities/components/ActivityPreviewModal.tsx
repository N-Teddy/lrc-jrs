import { useTranslation } from '@jrs/client-core';
import type { IActivity } from '@jrs/shared';
import { Clock, Eye, MapPin, PencilSimple } from '@phosphor-icons/react';
import type React from 'react';
import { useId } from 'react';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { ModalHeader } from '../../../components/ModalHeader';
import {
  formatActivityDateRange,
  getActivityTypeConfig,
} from '../utils/activity-ui.utils';
import {
  ActivityStatusBadge,
  ActivityTypeBadge,
  InterTownBadge,
} from './ActivityBadges';

interface ActivityPreviewModalProps {
  activity: IActivity;
  onClose: () => void;
  onViewDetails: () => void;
  /** The edit button is hidden without it. */
  onEdit?: () => void;
}

/** What a click on an activity in the calendar shows. */
export function ActivityPreviewModal({
  activity,
  onClose,
  onViewDetails,
  onEdit,
}: ActivityPreviewModalProps): React.ReactElement {
  const { t } = useTranslation();
  const titleId = useId();
  const { dateRange, timeRange } = formatActivityDateRange(
    activity.startDate,
    activity.endDate,
  );

  return (
    <AppModal
      isOpen
      onClose={onClose}
      closeOnEscape
      aria-labelledby={titleId}
      panelClassName="w-full max-w-xl bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden"
    >
      <ModalHeader
        icon={getActivityTypeConfig(activity.activityType, t).icon}
        title={activity.title}
        titleId={titleId}
        onClose={onClose}
      />

      <div className="p-6 flex flex-col gap-4 text-xs text-on-surface">
        <div className="flex items-center gap-1.5 flex-wrap">
          <ActivityTypeBadge type={activity.activityType} showIcon={false} />
          <ActivityStatusBadge status={activity.status} />
          <InterTownBadge activity={activity} />
        </div>

        <div className="flex items-center gap-2">
          <Clock size={16} weight="bold" className="text-primary-container" />
          <span>
            {dateRange} · {timeRange}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <MapPin size={16} weight="fill" className="text-brand-secondary" />
          <span>{activity.town?.name || '—'}</span>
        </div>

        {activity.notes && (
          <p className="text-on-surface-variant bg-surface-container-low p-3 rounded-sm border border-surface-container-highest whitespace-pre-line">
            {activity.notes}
          </p>
        )}

        <div className="flex items-center gap-2 pt-2">
          <Button onClick={onViewDetails} className="flex-1">
            <Eye size={16} weight="bold" />
            {t('activities:card.details')}
          </Button>
          {onEdit && (
            <Button variant="outline" onClick={onEdit}>
              <PencilSimple size={15} weight="bold" />
              {t('common:edit')}
            </Button>
          )}
        </div>
      </div>
    </AppModal>
  );
}
