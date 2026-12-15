import { useTranslation } from '@jrs/client-core';
import type { IUpcomingActivitySpotlight } from '@jrs/shared';
import {
  ArrowRight,
  CalendarBlank,
  Clock,
  MapPin,
  Sparkle,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';
import { colors } from '../../../constants/colors';
import {
  daysUntil,
  formatDate,
  formatTime,
  isToday,
} from '../../../shared/dates';
import { getActivityTypeConfig } from '../../activities/utils/activity-ui.utils';
import { ACTIVITY_TYPE_COLORS } from './ActivityTypeBreakdownCard';

interface UpcomingActivitySpotlightCardProps {
  activity?: IUpcomingActivitySpotlight;
  onOpenActivity?: (activityId: string) => void;
  onCreateActivity?: () => void;
}

export const UpcomingActivitySpotlightCard: React.FC<
  UpcomingActivitySpotlightCardProps
> = ({ activity, onOpenActivity, onCreateActivity }) => {
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language?.startsWith('fr') ? 'fr-FR' : 'en-US';
  if (!activity) {
    return (
      <div className="bg-white rounded-sm border border-surface-container-highest shadow-xs p-5 transition-all hover:border-border-strong">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-sm bg-surface-container-low text-outline flex items-center justify-center border border-surface-container-highest shrink-0">
              <CalendarBlank size={22} weight="duotone" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-sm text-on-surface">
                  {t(
                    'dashboard:upcoming.emptyTitle',
                    'Prochaine Activité à l’Agenda',
                  )}
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-surface-container-low text-outline text-[10px] font-bold border border-surface-container-highest">
                  {t('dashboard:upcoming.emptyBadge', 'Aucun événement')}
                </span>
              </div>
              <p className="text-xs text-outline mt-0.5">
                {t(
                  'dashboard:upcoming.emptyDesc',
                  'Aucune session n’est encore programmée pour votre paroisse sur cette période.',
                )}
              </p>
            </div>
          </div>
          {onCreateActivity && (
            <Button
              variant="primary"
              size="md"
              type="button"
              onClick={onCreateActivity}
              className="self-start sm:self-auto"
            >
              <span>
                {t('dashboard:upcoming.createCta', '+ Programmer une activité')}
              </span>
            </Button>
          )}
        </div>
      </div>
    );
  }

  const typeConfig = getActivityTypeConfig(activity.activityType);
  const typeColor =
    ACTIVITY_TYPE_COLORS[activity.activityType] || colors.primary;
  const start = new Date(activity.startDate);
  const localDaysUntil = Math.max(0, daysUntil(start) ?? activity.daysUntil);
  const isActivityToday = isToday(start);
  const formattedDate = formatDate(start, {
    locale: dateLocale,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const formattedTime = formatTime(start, {
    locale: dateLocale,
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="relative overflow-hidden bg-gradient-to-br from-[#fff7f5] via-white to-white rounded-sm border border-peach-container shadow-xs p-5 transition-all hover:border-peach-border-strong hover:shadow-sm">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Left Side: Activity Type Pill, Title, Details */}
        <div className="flex flex-col gap-2 min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold shadow-2xs border"
              style={{
                backgroundColor: `${typeColor}15`,
                color: typeColor,
                borderColor: `${typeColor}30`,
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: typeColor }}
              />
              {typeConfig.label}
            </span>

            {isActivityToday ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tertiary-fixed text-tertiary text-[10px] font-extrabold animate-pulse">
                <Sparkle size={11} weight="fill" />
                <span>{t('dashboard:todayBadge', 'Aujourd’hui !')}</span>
              </span>
            ) : localDaysUntil === 1 ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-on-primary-container text-primary-container text-[10px] font-bold border border-peach-container">
                {t('dashboard:upcoming.tomorrow', 'Demain')}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container-low text-on-surface-variant text-[10px] font-bold border border-surface-container-highest">
                {t('dashboard:upcoming.inDays', {
                  count: localDaysUntil,
                  defaultValue: 'Dans {{count}} jours',
                })}
              </span>
            )}

            <span className="text-[11px] text-outline font-medium hidden sm:inline">
              {t('dashboard:upcoming.organizerLabel', 'Pôle organisateur :')}{' '}
              <strong className="text-primary-container">
                {activity.hostTownName}
              </strong>
            </span>
          </div>

          <h3
            className="text-base sm:text-lg font-extrabold text-on-surface tracking-tight hover:text-primary-container transition-colors cursor-pointer line-clamp-1"
            onClick={() => onOpenActivity?.(activity.id)}
            title={activity.title}
          >
            {activity.title}
          </h3>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-on-surface-variant">
            <div className="flex items-center gap-1.5">
              <CalendarBlank
                size={14}
                className="text-primary-container shrink-0"
              />
              <span className="capitalize font-semibold">{formattedDate}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <Clock size={14} className="text-outline shrink-0" />
              <span className="font-mono text-[11px] font-bold text-on-surface">
                {formattedTime}
              </span>
            </div>

            {activity.locationVenue && (
              <div className="flex items-center gap-1.5 truncate max-w-xs">
                <MapPin size={14} className="text-outline shrink-0" />
                <span className="truncate">{activity.locationVenue}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: CTA Button */}
        <div className="shrink-0 flex items-center">
          <Button
            variant="custom"
            type="button"
            onClick={() => onOpenActivity?.(activity.id)}
            className="h-10 px-5 rounded-sm bg-primary-container hover:bg-brand-primary-hover text-white font-bold text-xs shadow-xs transition-all flex items-center gap-2 cursor-pointer group"
          >
            <span>{t('dashboard:upcoming.cta', 'Consulter le registre')}</span>
            <ArrowRight
              size={14}
              weight="bold"
              className="group-hover:translate-x-0.5 transition-transform"
            />
          </Button>
        </div>
      </div>
    </div>
  );
};
