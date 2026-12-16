import { useTranslation } from '@jrs/client-core';
import type { IDemographicsStats } from '@jrs/shared';
import { GenderIntersex } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { chartColors, colors } from '../../../constants/colors';
import { DonutChart, percentOf, SplitBar } from './charts';
import { CardBadge, DashboardCard } from './DashboardCard';

const AGE_GROUPS = [
  {
    key: 'junior18to21',
    label: 'dashboard:demographics.age.1821',
    hint: 'dashboard:demographics.ageJunior',
    color: colors.primary,
  },
  {
    key: 'core22to25',
    label: 'dashboard:demographics.age.2225',
    hint: 'dashboard:demographics.ageYoungAdult',
    color: colors.secondary,
  },
  {
    key: 'senior26to30',
    label: 'dashboard:demographics.age.2630',
    hint: 'dashboard:demographics.ageSenior',
    color: chartColors.deepOrange,
  },
  {
    key: 'mentors30Plus',
    label: 'dashboard:demographics.age.30plus',
    hint: 'dashboard:demographics.ageMentors',
    color: colors.outline,
  },
] as const;

interface DemographicsDistributionCardProps {
  demographics: IDemographicsStats;
}

export const DemographicsDistributionCard: React.FC<
  DemographicsDistributionCardProps
> = ({ demographics }) => {
  const { t } = useTranslation();
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const { ageBrackets, maleCount, femaleCount } = demographics;
  const slices = AGE_GROUPS.map((group) => ({
    ...group,
    label: t(group.label),
    hint: t(group.hint),
    count: ageBrackets[group.key],
  }));
  const totalWithAge = slices.reduce((sum, slice) => sum + slice.count, 0);
  const totalWithGender = maleCount + femaleCount;

  const genders = [
    {
      key: 'male',
      percent: demographics.malePercentage,
      color: chartColors.sky,
      label: t('dashboard:demographics.males', {
        pct: demographics.malePercentage,
      }),
      title: t('dashboard:demographics.maleTitle', {
        count: maleCount,
        pct: demographics.malePercentage,
      }),
    },
    {
      key: 'female',
      percent: demographics.femalePercentage,
      color: chartColors.rose,
      label: t('dashboard:demographics.females', {
        pct: demographics.femalePercentage,
      }),
      title: t('dashboard:demographics.femaleTitle', {
        count: femaleCount,
        pct: demographics.femalePercentage,
      }),
    },
  ];

  return (
    <DashboardCard
      icon={GenderIntersex}
      title={t('dashboard:demographics.title')}
      subtitle={t('dashboard:demographics.subtitle')}
      action={
        <CardBadge>
          {t('dashboard:demographics.membersBadge', {
            count: Math.max(totalWithAge, totalWithGender),
          })}
        </CardBadge>
      }
      footer={[
        t('dashboard:demographics.footerHint'),
        t('dashboard:demographics.footerLabel'),
      ]}
    >
      <div className="flex flex-col @sm:flex-row items-center gap-5">
        <DonutChart
          slices={slices}
          activeKey={activeKey}
          onActiveChange={setActiveKey}
          caption={t('dashboard:demographics.centerLabel')}
        />

        <ul className="grid grid-cols-2 gap-2 flex-1 min-w-0 w-full">
          {slices.map((slice) => (
            <li
              key={slice.key}
              onMouseEnter={() => setActiveKey(slice.key)}
              onMouseLeave={() => setActiveKey(null)}
              className={`p-2 rounded-sm border transition-colors hover:bg-surface-container-low ${
                slice.key === activeKey
                  ? 'bg-surface-container-low border-primary-container/40'
                  : 'bg-surface-container-low/40 border-surface-container-highest'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-[11px] text-on-surface">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="truncate">{slice.label}</span>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 mt-1 text-[10px]">
                <span className="text-outline">{slice.hint}</span>
                <span
                  className="font-mono font-bold"
                  style={{ color: slice.color }}
                >
                  {slice.count} ({percentOf(slice.count, totalWithAge)}%)
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5 pt-3 border-t border-surface-container flex flex-col gap-2">
        {totalWithGender === 0 ? (
          <p className="py-3 text-center text-xs text-outline">
            {t('dashboard:demographics.noGenderData')}
          </p>
        ) : (
          <>
            <div className="flex items-center justify-between text-xs font-bold">
              {genders.map((gender) => (
                <span
                  key={gender.key}
                  className="flex items-center gap-1.5"
                  style={{ color: gender.color }}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-current" />
                  {gender.label}
                </span>
              ))}
            </div>
            <SplitBar parts={genders} />
          </>
        )}
      </div>
    </DashboardCard>
  );
};
