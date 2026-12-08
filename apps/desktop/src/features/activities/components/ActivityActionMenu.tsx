import { useTownContext, useTranslation } from '@jrs/client-core';
import { ActivityStatus, type IActivity } from '@jrs/shared';
import {
  ArrowCounterClockwise,
  ClockCounterClockwise,
  DotsThreeVertical,
  Eye,
  PencilSimple,
  Trash,
  XCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';

export interface ActivityActionMenuProps {
  activity: IActivity;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onViewDetails: (activity: IActivity) => void;
  onEditActivity: (activity: IActivity) => void;
  onViewHistory: (activity: IActivity) => void;
  onCancelActivity?: (activity: IActivity) => void;
  onUndoCancelActivity?: (activity: IActivity) => void;
  onDeleteActivity?: (activity: IActivity) => void;
  isPrivileged: boolean;
  align?: 'right' | 'left';
  openUpwards?: boolean;
}

export const ActivityActionMenu: React.FC<ActivityActionMenuProps> = ({
  activity,
  isOpen,
  onToggle,
  onClose,
  onViewDetails,
  onEditActivity,
  onViewHistory,
  onCancelActivity,
  onUndoCancelActivity,
  onDeleteActivity,
  isPrivileged,
  align = 'right',
  openUpwards = false,
}) => {
  const { t } = useTranslation();
  const { canWrite, activeTownId } = useTownContext();
  const isHostTown =
    !activeTownId || activeTownId === (activity.hostTownId || activity.townId);
  const canManageActivity = canWrite && (isHostTown || isPrivileged);
  const historyCount = activity.changeHistory?.length || 0;
  const isCompleted =
    activity.status === ActivityStatus.COMPLETED ||
    new Date(activity.endDate).getTime() < Date.now();
  const isCancelled = activity.status === ActivityStatus.CANCELLED;

  const startDate = new Date(activity.startDate);
  const now = new Date();
  const startDay = new Date(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate(),
    0,
    0,
    0,
    0,
  );
  const todayDay = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0,
  );
  const isDayOfActivityOrLater = todayDay.getTime() >= startDay.getTime();

  return (
    <div
      className={`relative inline-flex items-center justify-end shrink-0 ${
        isOpen ? 'z-30' : ''
      }`}
    >
      <Button
        variant="custom"
        type="button"
        onClick={onToggle}
        className="w-6 h-6 rounded-md hover:bg-[#eddcd5] text-outline hover:text-primary-container flex items-center justify-center transition-colors cursor-pointer"
        aria-label={t('activities:actions.menuLabel', 'Activity Actions')}
      >
        <DotsThreeVertical size={16} weight="bold" />
      </Button>

      {isOpen && (
        <div
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} ${
            openUpwards
              ? 'bottom-full mb-1.5 origin-bottom-right'
              : 'top-full mt-1 origin-top-right'
          } w-max min-w-[200px] whitespace-nowrap bg-white rounded-xl border border-surface-container-highest shadow-xl py-1 z-40 flex flex-col animate-in fade-in zoom-in-95 duration-100 text-left`}
          onMouseLeave={onClose}
        >
          {/* Activity Details Action */}
          <Button
            variant="custom"
            type="button"
            onClick={() => {
              onClose();
              onViewDetails(activity);
            }}
            className="w-full px-3 py-1.5 text-left text-xs text-on-surface hover:bg-surface-container-low flex items-center gap-2 font-medium cursor-pointer whitespace-nowrap"
          >
            <Eye size={14} weight="bold" className="text-primary-container" />
            <span>{t('activities:card.details', 'Details')}</span>
          </Button>

          {canManageActivity && !isCompleted && (
            <Button
              variant="custom"
              type="button"
              onClick={() => {
                onClose();
                onEditActivity(activity);
              }}
              className="w-full px-3 py-1.5 text-left text-xs text-on-surface hover:bg-surface-container-low flex items-center gap-2 font-medium cursor-pointer whitespace-nowrap"
            >
              <PencilSimple size={14} weight="bold" />
              <span>
                {t('activities:editOrReschedule', 'Edit / Reschedule')}
              </span>
            </Button>
          )}

          {canManageActivity &&
            !isCompleted &&
            !isCancelled &&
            onCancelActivity && (
              <Button
                variant="custom"
                type="button"
                onClick={() => {
                  onClose();
                  onCancelActivity(activity);
                }}
                className="w-full px-3 py-1.5 text-left text-xs text-error hover:bg-error-container flex items-center gap-2 font-medium cursor-pointer whitespace-nowrap"
              >
                <XCircle size={14} weight="bold" />
                <span>
                  {t('activities:detail.cancelActivity', 'Cancel Activity')}
                </span>
              </Button>
            )}

          {canManageActivity && isCancelled && onUndoCancelActivity && (
            <Button
              variant="custom"
              type="button"
              onClick={() => {
                onClose();
                onUndoCancelActivity(activity);
              }}
              className="w-full px-3 py-1.5 text-left text-xs text-brand-secondary hover:bg-brand-secondary-subtle flex items-center gap-2 font-medium cursor-pointer whitespace-nowrap"
            >
              <ArrowCounterClockwise size={14} weight="bold" />
              <span>
                {t('activities:detail.restoreActivity', 'Restore Activity')}
              </span>
            </Button>
          )}

          <Button
            variant="custom"
            type="button"
            onClick={() => {
              onClose();
              onViewHistory(activity);
            }}
            className="w-full px-3 py-1.5 text-left text-xs text-on-surface hover:bg-surface-container-low flex items-center gap-2 font-medium cursor-pointer whitespace-nowrap"
          >
            <ClockCounterClockwise size={14} weight="bold" />
            <span>
              {t('activities:card.viewHistory', {
                count: historyCount,
              })}
            </span>
          </Button>

          {/* Delete action is forbidden before start date per item 3 */}
          {canManageActivity &&
            isPrivileged &&
            isDayOfActivityOrLater &&
            onDeleteActivity && (
              <Button
                variant="custom"
                type="button"
                onClick={() => {
                  onClose();
                  onDeleteActivity(activity);
                }}
                className="w-full px-3 py-1.5 text-left text-xs text-error hover:bg-error-container flex items-center gap-2 font-semibold cursor-pointer border-t border-surface-container mt-0.5 whitespace-nowrap"
              >
                <Trash size={14} weight="bold" />
                <span>{t('activities:actions.delete')}</span>
              </Button>
            )}
        </div>
      )}
    </div>
  );
};
