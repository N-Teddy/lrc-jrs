import { useTranslation } from '@jrs/client-core';
import type { IUpcomingBirthday } from '@jrs/shared';
import {
  Cake,
  Confetti,
  Gift,
  Sparkle,
  WhatsappLogo,
} from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../components/Button';
import { UserAvatar } from '../../../components/UserAvatar';
import { formatDate, getMonthNames } from '../../../shared/dates';
import { getWhatsAppUrl } from '../../../shared/formatting';
import { DashboardCard } from './DashboardCard';

/** The day and month, e.g. "22 déc.". Any year will do. */
const birthdayOf = ({ birthMonth, birthDay }: IUpcomingBirthday) =>
  formatDate(new Date(2000, birthMonth - 1, birthDay), {
    day: 'numeric',
    month: 'short',
  });

interface UpcomingBirthdaysCardProps {
  birthdays: IUpcomingBirthday[];
  onTriggerCelebration: (celebrant: IUpcomingBirthday) => void;
}

export const UpcomingBirthdaysCard: React.FC<UpcomingBirthdaysCardProps> = ({
  birthdays,
  onTriggerCelebration,
}) => {
  const { t } = useTranslation();
  const today = new Date();
  const capitalizedMonth = getMonthNames('long')[today.getMonth()];

  const todayCount = birthdays.filter((b) => b.isToday).length;

  return (
    <DashboardCard
      icon={Cake}
      iconTone="success"
      title={t('dashboard:birthdays.title')}
      subtitle={t('dashboard:birthdays.monthLine', {
        month: capitalizedMonth,
        year: today.getFullYear(),
        count: birthdays.length,
      })}
      footer={[t('dashboard:birthdays.footer')]}
    >
      {todayCount > 0 && (
        <div className="p-3 rounded-sm bg-brand-secondary-subtle border border-secondary-container flex items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkle
              size={18}
              weight="fill"
              className="text-brand-secondary shrink-0"
            />
            <span className="text-xs font-black text-brand-secondary truncate">
              {todayCount === 1
                ? t('dashboard:birthdays.todaySingle')
                : t('dashboard:birthdays.todayMany', { count: todayCount })}
            </span>
          </div>
          <Button
            variant="custom"
            onClick={() => {
              const celebrant = birthdays.find((b) => b.isToday);
              if (celebrant) {
                onTriggerCelebration(celebrant);
              }
            }}
            className="px-3 py-1.5 rounded-sm bg-brand-secondary hover:opacity-90 text-white text-xs font-extrabold shadow-xs transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Confetti size={14} weight="bold" />
            <span>{t('dashboard:birthdays.celebrate')}</span>
          </Button>
        </div>
      )}

      {birthdays.length > 0 && (
        <div className="pt-3 pb-1">
          <div className="text-[10px] font-extrabold text-outline uppercase tracking-wider mb-2 flex items-center justify-between">
            <span>{t('dashboard:birthdays.featured')}</span>
            <span className="text-brand-secondary">
              {t('dashboard:birthdays.memberCount', {
                count: birthdays.length,
              })}
            </span>
          </div>
          <div className="flex items-center gap-3 overflow-x-auto pb-1.5 scrollbar-none">
            {birthdays.map((b) => {
              const firstName = b.fullName.split(' ')[0];
              return (
                <Button
                  variant="custom"
                  key={`strip-${b.id}`}
                  onClick={() => onTriggerCelebration(b)}
                  className="flex flex-col items-center gap-1 shrink-0 group cursor-pointer focus:outline-none"
                  title={`${b.fullName} • ${birthdayOf(b)}`}
                >
                  <div className="relative">
                    <UserAvatar
                      avatarUrl={b.avatarUrl}
                      name={b.fullName}
                      size="md"
                      className={`transition-transform group-hover:scale-105 ${
                        b.isToday
                          ? 'ring-2 ring-brand-secondary ring-offset-2'
                          : 'ring-1 ring-surface-container-highest'
                      }`}
                    />
                    <div
                      className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-[9px] shadow-xs border border-white ${
                        b.isToday
                          ? 'bg-brand-secondary text-white'
                          : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      🎂
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-on-surface group-hover:text-brand-secondary truncate max-w-[56px] text-center">
                    {firstName}
                  </span>
                </Button>
              );
            })}
          </div>
        </div>
      )}

      <div className="py-2 flex flex-col gap-2 flex-1 overflow-y-auto max-h-[250px] pr-1">
        {birthdays.length === 0 ? (
          <div className="py-8 px-4 text-center text-xs text-outline flex flex-col items-center justify-center gap-2.5 bg-surface-container-low/40 rounded-sm border border-dashed border-surface-container-highest">
            <div className="w-12 h-12 rounded-sm bg-brand-secondary-subtle text-brand-secondary flex items-center justify-center border border-secondary-container">
              <Gift size={24} weight="duotone" />
            </div>
            <div>
              <p className="font-extrabold text-sm text-on-surface">
                {t('dashboard:birthdays.emptyTitle', {
                  month: capitalizedMonth,
                })}
              </p>
              <p className="text-[11px] text-outline mt-1 max-w-[240px]">
                {t('dashboard:birthdays.emptyDesc')}
              </p>
            </div>
          </div>
        ) : (
          birthdays.map((b) => {
            const whatsappUrl = b.phoneNumber
              ? getWhatsAppUrl(
                  b.phoneNumber,
                  t('dashboard:birthdays.whatsappMessage', {
                    name: b.fullName,
                  }),
                )
              : undefined;

            return (
              <div
                key={b.id}
                className={`p-2.5 rounded-sm border transition-all flex items-center justify-between gap-2.5 ${
                  b.isToday
                    ? 'bg-brand-secondary-subtle border-secondary-container ring-1 ring-brand-secondary/20 shadow-xs'
                    : 'bg-surface-container-low/40 border-surface-container-highest hover:bg-surface-container-low '
                }`}
              >
                {/* Celebrant Info */}
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="relative shrink-0">
                    <UserAvatar
                      avatarUrl={b.avatarUrl}
                      name={b.fullName}
                      size="sm"
                      className={
                        b.isToday
                          ? 'border-2 border-brand-secondary bg-brand-secondary-subtle text-brand-secondary'
                          : undefined
                      }
                    />
                    {b.isToday && (
                      <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-brand-secondary text-white flex items-center justify-center shadow-xs border border-white">
                        <Cake size={9} weight="fill" />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="font-bold text-xs text-on-surface truncate leading-tight"
                        title={b.fullName}
                      >
                        {b.fullName}
                      </span>
                      {b.ageTurning > 0 && (
                        <span className="text-[10px] font-extrabold text-brand-secondary shrink-0">
                          (
                          {t('dashboard:birthdays.ageYears', {
                            count: b.ageTurning,
                          })}
                          )
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-outline font-medium">
                      {b.isToday ? (
                        <span className="font-extrabold text-brand-secondary flex items-center gap-0.5">
                          <Sparkle size={10} weight="fill" />
                          <span>{t('dashboard:todayBadge')}</span>
                        </span>
                      ) : b.daysUntil > 0 ? (
                        <span className="text-on-surface-variant font-semibold">
                          {t('dashboard:birthdays.inDays', {
                            date: birthdayOf(b),
                            count: b.daysUntil,
                          })}
                        </span>
                      ) : (
                        <span className="text-outline">
                          {t('dashboard:birthdays.past', {
                            date: birthdayOf(b),
                          })}
                        </span>
                      )}
                      {b.homeTownName && (
                        <span className="text-outline truncate">
                          • {b.homeTownName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="flex items-center gap-1 shrink-0">
                  {b.isToday && (
                    <Button
                      variant="custom"
                      onClick={() => onTriggerCelebration(b)}
                      className="px-2.5 py-1 rounded-sm bg-brand-secondary hover:opacity-90 text-white text-[10px] font-extrabold shadow-xs transition-colors flex items-center gap-1 cursor-pointer"
                      title={t('dashboard:birthdays.playTitle')}
                    >
                      <Confetti size={12} weight="bold" />
                      <span className="hidden sm:inline">
                        {t('dashboard:birthdays.celebrateCta')}
                      </span>
                    </Button>
                  )}

                  {whatsappUrl && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="w-8 h-8 rounded-sm bg-brand-secondary-subtle hover:bg-whatsapp text-whatsapp-dark hover:text-white flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                      title={t('dashboard:birthdays.whatsappTitle', {
                        name: b.fullName,
                      })}
                    >
                      <WhatsappLogo size={16} weight="fill" />
                    </a>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </DashboardCard>
  );
};
