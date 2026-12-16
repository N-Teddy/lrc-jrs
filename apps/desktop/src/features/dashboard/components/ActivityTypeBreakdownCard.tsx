import { useTranslation } from '@jrs/client-core';
import type { IActivityTypeDistribution } from '@jrs/shared';
import { SquaresFour } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { getActivityTypeConfig } from '../../activities/utils/activity-ui.utils';
import { DonutChart, percentOf, SplitBar } from './charts';
import { CardBadge, DashboardCard } from './DashboardCard';

interface ActivityTypeBreakdownCardProps {
  distribution: IActivityTypeDistribution[];
}

export const ActivityTypeBreakdownCard: React.FC<
  ActivityTypeBreakdownCardProps
> = ({ distribution }) => {
  const { t } = useTranslation();
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const total = distribution.reduce((sum, item) => sum + item.count, 0);
  const slices = distribution.map(({ type, count }) => {
    const { label, color } = getActivityTypeConfig(type, t);
    const percent = percentOf(count, total);
    return {
      key: type,
      label,
      color,
      count,
      percent,
      title: t('dashboard:activityTypes.sliceTitle', {
        label,
        count,
        pct: percent,
      }),
    };
  });

  return (
    <DashboardCard
      icon={SquaresFour}
      title={t('dashboard:activityTypes.title')}
      subtitle={t('dashboard:activityTypes.subtitle')}
      action={
        <CardBadge>
          {t('dashboard:activityTypes.sessionsBadge', { count: total })}
        </CardBadge>
      }
      footer={[
        t('dashboard:activityTypes.footerHint'),
        t('dashboard:activityTypes.footerLabel'),
      ]}
    >
      <div className="flex flex-col @sm:flex-row items-center gap-5">
        <DonutChart
          slices={slices}
          activeKey={activeKey}
          onActiveChange={setActiveKey}
          caption={
            total <= 1
              ? t('dashboard:activityTypes.sessionOne')
              : t('dashboard:activityTypes.sessionOther')
          }
        />

        <ul className="flex flex-col gap-1.5 flex-1 min-w-0 w-full">
          {slices.map((slice) => (
            <li
              key={slice.key}
              onMouseEnter={() => setActiveKey(slice.key)}
              onMouseLeave={() => setActiveKey(null)}
              className={`px-2.5 py-1 rounded-sm border flex items-center gap-2 text-[11px] transition-colors hover:bg-surface-container-low ${
                slice.key === activeKey
                  ? 'bg-surface-container-low border-primary-container/40'
                  : slice.count > 0
                    ? 'bg-surface-container-low/40 border-surface-container-highest'
                    : 'border-transparent'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: slice.color }}
              />
              <span
                className={`truncate flex-1 ${
                  slice.count > 0
                    ? 'font-bold text-on-surface'
                    : 'font-medium text-outline'
                }`}
              >
                {slice.label}
              </span>
              <span
                className="font-mono font-bold shrink-0"
                style={{ color: slice.count > 0 ? slice.color : undefined }}
              >
                {slice.count > 0 ? `${slice.count} (${slice.percent}%)` : 0}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {total > 0 && (
        <div className="pt-4">
          <SplitBar parts={slices} />
        </div>
      )}
    </DashboardCard>
  );
};
