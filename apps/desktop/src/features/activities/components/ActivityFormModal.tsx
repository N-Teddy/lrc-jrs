import {
  ApiError,
  useActivityDetailQuery,
  useAuth,
  useCreateActivityMutation,
  useTownContext,
  useTranslation,
  useUpdateActivityMutation,
} from '@jrs/client-core';
import {
  ActivityStatus,
  ActivityType,
  ErrorCode,
  evaluateTownPermissions,
  type IActivity,
} from '@jrs/shared';
import {
  ArrowsClockwise,
  CalendarPlus,
  Info,
  MapPin,
} from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { CustomSelect } from '../../../components';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { FormErrorNotice } from '../../../components/FormErrorNotice';
import { Input } from '../../../components/Input';
import { ModalHeader } from '../../../components/ModalHeader';
import { useSubmitOnce } from '../../../hooks/use-submit-once';
import {
  type ActivityFormValues,
  getActivityChanges,
  getActivityFormError,
  getScheduledStatus,
  toActivityFormValues,
  toCreateActivityDto,
} from './activity-form/activity-form.utils';
import { IncludedTownsPicker } from './activity-form/IncludedTownsPicker';
import { ScheduleSection } from './activity-form/ScheduleSection';

interface ActivityFormModalProps {
  /** The activity to edit. Leave out to plan a new one in the active town. */
  activity?: IActivity;
  onClose: () => void;
}

const TITLE_MAX_LENGTH = 80;

/** Render only while open, so every opening starts from the saved values. */
export const ActivityFormModal: React.FC<ActivityFormModalProps> = ({
  activity,
  onClose,
}) => {
  const { t } = useTranslation(['activities', 'common', 'errors']);
  const { user } = useAuth();
  const { activeTownId, availableTowns } = useTownContext();
  const createActivity = useCreateActivityMutation();
  const updateActivity = useUpdateActivityMutation();
  const submit = useSubmitOnce();
  // The latest saved version, to reload the form when someone else saved.
  const latest = useActivityDetailQuery(activity?.id ?? '');

  /** The saved activity this form edits; replaced when the user reloads. */
  const [base, setBase] = useState(activity);
  const [initial, setInitial] = useState(() =>
    toActivityFormValues(activity, activeTownId ?? ''),
  );
  const [values, setValues] = useState(initial);
  const [changeReason, setChangeReason] = useState('');
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [isOutdated, setIsOutdated] = useState(false);

  const changes = getActivityChanges(initial, values);
  const hasChanges = !activity || Object.keys(changes).length > 0;
  const isSaving =
    submit.isRunning || createActivity.isPending || updateActivity.isPending;

  /** Starts again from what is saved now. The user makes their changes again. */
  const reload = async () => {
    const { data: fresh } = await latest.refetch();
    if (!fresh) return;
    const freshValues = toActivityFormValues(fresh, activeTownId ?? '');
    setBase(fresh);
    setInitial(freshValues);
    setValues(freshValues);
    setIsOutdated(false);
    setErrorKey(null);
  };
  const status =
    activity?.status === ActivityStatus.CANCELLED
      ? ActivityStatus.CANCELLED
      : getScheduledStatus(values);

  // A new activity belongs to the town chosen here, so it must be one the user
  // manages. An existing one keeps its host and may move to any town.
  const townChoices = availableTowns.filter(
    (town) =>
      activity || (user && evaluateTownPermissions(user, town.id).canWrite),
  );

  const change = (update: Partial<ActivityFormValues>) =>
    setValues((previous) => ({ ...previous, ...update }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem =
      getActivityFormError(values, !activity || Boolean(changes.startDate)) ??
      (activity && !changeReason.trim()
        ? 'activities:form.errorReasonRequired'
        : null);
    setErrorKey(problem);
    if (problem) return;
    await submit.run(async () => {
      try {
        if (activity) {
          await updateActivity.mutateAsync({
            id: activity.id,
            dto: {
              ...changes,
              changeReason: changeReason.trim(),
              expectedVersion: base?.editVersion ?? 0,
            },
          });
        } else {
          await createActivity.mutateAsync(toCreateActivityDto(values));
        }
        onClose();
      } catch (error) {
        // HttpService displays the localized API error. When someone else
        // saved first, this form is outdated: offer to reload it.
        if (
          error instanceof ApiError &&
          error.errorCode === ErrorCode.ACTIVITY_VERSION_CONFLICT
        ) {
          setIsOutdated(true);
          setErrorKey('errors:ERR_ACTIVITY_VERSION_CONFLICT');
          void latest.refetch();
        }
      }
    });
  };

  return (
    <AppModal
      isOpen
      onClose={isSaving ? undefined : onClose}
      closeOnBackdrop={false}
      closeOnEscape
      aria-labelledby="activity-form-title"
      panelClassName="relative w-full max-w-2xl bg-white rounded-xl border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]"
    >
      <ModalHeader
        titleId="activity-form-title"
        icon={CalendarPlus}
        title={
          activity
            ? t('activities:editActivity')
            : t('activities:createActivity')
        }
        subtitle={
          activity
            ? t('activities:form.editSubtitle')
            : t('activities:form.createSubtitle')
        }
        onClose={onClose}
      />

      <form
        onSubmit={handleSubmit}
        className="overflow-y-auto p-7 flex flex-col gap-6 text-xs text-on-surface"
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="activity-title-input"
                className="font-bold text-on-surface"
              >
                {t('activities:form.titleLabel')}{' '}
                <span className="text-primary-container">*</span>
              </label>
              <span className="text-[11px] text-outline">
                {t('activities:form.titleLength', {
                  length: values.title.length,
                  max: TITLE_MAX_LENGTH,
                })}
              </span>
            </div>
            <Input
              id="activity-title-input"
              maxLength={TITLE_MAX_LENGTH}
              required
              value={values.title}
              onChange={(e) => change({ title: e.target.value })}
              placeholder={t('activities:form.titlePlaceholder')}
              className="h-10 px-3.5 bg-surface-container-low"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            <div className="flex flex-col gap-2">
              <label
                htmlFor="activity-category"
                className="font-bold text-on-surface"
              >
                {t('activities:activityType')}{' '}
                <span className="text-primary-container">*</span>
              </label>
              <CustomSelect<ActivityType>
                id="activity-category"
                value={values.activityType}
                onChange={(activityType) => change({ activityType })}
                options={Object.values(ActivityType).map((value) => ({
                  value,
                  label: t(`activities:types.${value}`),
                }))}
                variant="form"
                size="md"
                className="w-full"
              />
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="activity-town"
                className="font-bold text-on-surface flex items-center gap-1.5"
              >
                <MapPin
                  size={14}
                  weight="fill"
                  className="text-brand-secondary"
                />
                <span>{t('activities:form.hostTown')}</span>
                <span className="text-primary-container">*</span>
              </label>
              <CustomSelect<string>
                id="activity-town"
                value={values.townId}
                onChange={(townId) =>
                  change({
                    townId,
                    includedTownIds: values.includedTownIds.filter(
                      (id) => id !== townId,
                    ),
                  })
                }
                options={townChoices.map((town) => ({
                  value: town.id,
                  label: `${town.name} (${town.code})`,
                }))}
                variant="form"
                size="md"
                className="w-full"
              />
            </div>

            <IncludedTownsPicker
              towns={availableTowns.filter(
                (town) =>
                  town.id !== values.townId && town.id !== activity?.hostTownId,
              )}
              selectedIds={values.includedTownIds}
              onChange={(includedTownIds) => change({ includedTownIds })}
            />
          </div>
        </div>

        <ScheduleSection
          startDate={values.startDate}
          endDate={values.endDate}
          onStartDateChange={(startDate) => change({ startDate })}
          onEndDateChange={(endDate) => change({ endDate })}
          status={status}
        />

        {activity && (
          <div className="flex flex-col gap-2 p-4 bg-surface-container-low rounded-md border border-surface-container-highest">
            <label
              htmlFor="activity-change-reason-input"
              className="flex items-center gap-1.5 text-xs font-bold text-primary-container"
            >
              <Info size={16} weight="bold" />
              <span>{t('activities:form.changeReason')}</span>
            </label>
            <p className="text-[11px] text-outline">
              {t('activities:form.changeReasonDesc')}
            </p>
            <Input
              id="activity-change-reason-input"
              value={changeReason}
              onChange={(e) => setChangeReason(e.target.value)}
              placeholder={t('activities:form.changeReasonPlaceholder')}
              className="mt-1"
            />
          </div>
        )}

        <FormErrorNotice message={errorKey && t(errorKey)} />
        {isOutdated && (
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            loading={latest.isFetching}
            onClick={() => void reload()}
          >
            <ArrowsClockwise size={14} weight="bold" />
            <span>{t('activities:form.reloadLatest')}</span>
          </Button>
        )}

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-surface-container">
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            {t('common:cancel')}
          </Button>
          <Button
            type="submit"
            loading={isSaving}
            disabled={!hasChanges || isOutdated}
            title={hasChanges ? undefined : t('activities:form.noChanges')}
          >
            {activity
              ? t('activities:form.saveChanges')
              : t('activities:createActivity')}
          </Button>
        </div>
      </form>
    </AppModal>
  );
};
