import { useTranslation } from '@jrs/client-core';
import type { IUpcomingBirthday } from '@jrs/shared';
import { Cake, Confetti, X } from '@phosphor-icons/react';
import { Fireworks } from 'fireworks-js';
import { useReducedMotionConfig } from 'motion/react';
import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { UserAvatar } from '../../../components/UserAvatar';
import { chartColors, colors } from '../../../constants/colors';
import { formatDate } from '../../../shared/dates';
import { WhatsAppWishLink } from './WhatsAppWishLink';

interface BirthdayCelebrationOverlayProps {
  /** One person, or everyone who has their birthday on the same day. */
  celebrants: IUpcomingBirthday[];
  currentUserId: string;
  onClose: () => void;
}

const BALLOON_COLORS = [
  colors.primary, // Brand Terracotta
  chartColors.forest, // Forest Green
  chartColors.deepOrange, // Deep Orange
  chartColors.amber, // Golden Amber
  chartColors.purple, // Festive Purple
  chartColors.sky, // Sky Blue
  chartColors.rose, // Rose Pink
  chartColors.emerald, // Emerald
];

const CONFETTI_COLORS = [
  colors.primary,
  chartColors.amber,
  chartColors.forest,
  chartColors.purple,
  chartColors.sky,
  chartColors.red,
  chartColors.emerald,
  chartColors.pink,
  chartColors.orange,
];

/** The age they turn and their town. */
function CelebrantDetails({ celebrant }: { celebrant: IUpcomingBirthday }) {
  const { t } = useTranslation();
  const { ageTurning, birthDay, birthMonth, homeTownName, isToday } = celebrant;

  let age = t('dashboard:celebration.newYear');
  if (ageTurning > 0) {
    age = isToday
      ? t('dashboard:celebration.ageToday', { count: ageTurning })
      : t('dashboard:celebration.ageOn', {
          count: ageTurning,
          date: formatDate(new Date(2000, birthMonth - 1, birthDay), {
            day: 'numeric',
            month: 'long',
          }),
        });
  }

  return (
    <p className="mt-0.5 text-xs font-medium text-outline">
      <span className="font-bold text-primary-container">{age}</span>
      {homeTownName &&
        ` • ${t('dashboard:celebration.hubPrefix', { name: homeTownName })}`}
    </p>
  );
}

export const BirthdayCelebrationOverlay: React.FC<
  BirthdayCelebrationOverlayProps
> = ({ celebrants, currentUserId, onClose }) => {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotionConfig();

  const [celebrant] = celebrants;
  const isShared = celebrants.length > 1;
  const isSelf = celebrant.id === currentUserId;
  // Fireworks and wishes only on the day itself; other days just give the date.
  const isToday = celebrants.every((person) => person.isToday);
  const isPast = !isToday && celebrant.daysUntil <= 0;
  const birthdayDate = formatDate(
    new Date(2000, celebrant.birthMonth - 1, celebrant.birthDay),
    { day: 'numeric', month: 'long' },
  );

  let greeting: string;
  let message: string | null;
  if (isShared) {
    greeting = t('dashboard:birthdays.todayMany', { count: celebrants.length });
    message = t('dashboard:celebration.manyQuote');
  } else if (isToday) {
    greeting = t(
      isSelf
        ? 'dashboard:celebration.selfGreeting'
        : 'dashboard:celebration.otherGreeting',
      { name: celebrant.fullName },
    );
    message = t(
      isSelf
        ? 'dashboard:celebration.selfQuote'
        : 'dashboard:celebration.otherQuote',
      {
        town:
          celebrant.homeTownName ||
          t('dashboard:celebration.communityFallback'),
      },
    );
  } else {
    const greetingKey = isSelf
      ? isPast
        ? 'dashboard:celebration.selfPastGreeting'
        : 'dashboard:celebration.selfUpcomingGreeting'
      : isPast
        ? 'dashboard:celebration.pastGreeting'
        : 'dashboard:celebration.upcomingGreeting';
    greeting = t(greetingKey, {
      name: celebrant.fullName,
      date: birthdayDate,
    });
    message = isSelf
      ? null
      : t(
          isPast
            ? 'dashboard:celebration.pastQuote'
            : 'dashboard:celebration.upcomingQuote',
        );
  }
  const showAnimations = isToday && !reduceMotion;
  const [animationKey, setAnimationKey] = useState(0);
  const fireworksContainerRef = useRef<HTMLDivElement>(null);

  // Fireworks layer — restarts on replay
  // biome-ignore lint/correctness/useExhaustiveDependencies: animationKey intentionally restarts the show
  useEffect(() => {
    const container = fireworksContainerRef.current;
    if (!container || !showAnimations) return;

    const fireworks = new Fireworks(container, {
      hue: { min: 0, max: 360 },
      intensity: 35,
      particles: 70,
    });
    fireworks.start();

    return () => {
      fireworks.stop(true);
    };
  }, [animationKey, showAnimations]);

  // Generate randomized balloons
  // biome-ignore lint/correctness/useExhaustiveDependencies: animationKey is an intentional trigger to regenerate randomized positions
  const balloons = useMemo(() => {
    if (!isToday) return [];
    return Array.from({ length: 16 }).map((_, i) => {
      const left = 5 + Math.random() * 90; // 5% to 95%
      const duration = 5.5 + Math.random() * 3.5; // 5.5s to 9s
      const delay = Math.random() * 2.5; // 0 to 2.5s
      const size = 38 + Math.random() * 30; // 38px to 68px
      const color =
        BALLOON_COLORS[Math.floor(Math.random() * BALLOON_COLORS.length)];
      const wobbleDuration = 2 + Math.random() * 1.5;
      const wobbleOffset = (Math.random() - 0.5) * 40;

      return {
        id: i,
        left,
        duration,
        delay,
        size,
        color,
        wobbleDuration,
        wobbleOffset,
      };
    });
  }, [animationKey, isToday]);

  // Generate randomized confetti particles
  // biome-ignore lint/correctness/useExhaustiveDependencies: animationKey is an intentional trigger to regenerate randomized positions
  const confettiParticles = useMemo(() => {
    if (!isToday) return [];
    return Array.from({ length: 42 }).map((_, i) => {
      const left = Math.random() * 100; // 0% to 100%
      const duration = 3.5 + Math.random() * 3; // 3.5s to 6.5s
      const delay = Math.random() * 2;
      const size = 6 + Math.random() * 8; // 6px to 14px
      const color =
        CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
      const isRound = Math.random() > 0.6;
      const rotationSpeed = 2 + Math.random() * 3;

      return {
        id: i,
        left,
        duration,
        delay,
        size,
        color,
        isRound,
        rotationSpeed,
      };
    });
  }, [animationKey, isToday]);

  // Restart animation
  const handleReplay = () => {
    setAnimationKey((prev) => prev + 1);
  };

  return (
    <AppModal
      isOpen
      onClose={onClose}
      closeOnEscape
      aria-label={greeting}
      overlayClassName="fixed inset-0 z-50 select-none animate-in fade-in duration-300"
      panelClassName="absolute inset-0 overflow-hidden"
    >
      {/* Subtle celebratory dark backdrop */}
      <div
        className="absolute inset-0 bg-on-surface/40 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />

      {/* Fireworks Layer */}
      <div
        ref={fireworksContainerRef}
        className="absolute inset-0 pointer-events-none z-10"
      />

      {/* Floating Balloons Layer (Ascending from bottom) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {balloons.map((b) => (
          <div
            key={`balloon-${animationKey}-${b.id}`}
            className="absolute bottom-[-160px]"
            style={{
              left: `${b.left}%`,
              animation: `floatUpward ${b.duration}s ease-in-out ${b.delay}s infinite`,
            }}
          >
            <div
              style={{
                animation: `balloonWobble ${b.wobbleDuration}s ease-in-out infinite alternate`,
              }}
              className="flex flex-col items-center drop-shadow-md"
            >
              {/* Balloon Shape */}
              <div
                style={{
                  width: `${b.size}px`,
                  height: `${b.size * 1.22}px`,
                  backgroundColor: b.color,
                  borderRadius: '50% 50% 50% 50% / 40% 40% 60% 60%',
                  boxShadow: `inset -4px -6px 10px rgba(0,0,0,0.25), inset 4px 6px 8px rgba(255,255,255,0.4)`,
                }}
                className="relative"
              >
                {/* Specular Highlight */}
                <div className="absolute top-[12%] left-[18%] w-[22%] h-[30%] bg-white/45 rounded-full rotate-[-25deg]" />
              </div>

              {/* Balloon Knot */}
              <div
                style={{
                  borderTopColor: b.color,
                }}
                className="w-0 h-0 border-x-[4px] border-x-transparent border-t-[5px] -mt-[1px]"
              />

              {/* Balloon String */}
              <svg
                width="12"
                height="45"
                viewBox="0 0 12 45"
                className="stroke-[#4a403b]/60 stroke-[1.2] fill-none -mt-[1px]"
              >
                <path d="M 6 0 Q 1 12, 6 22 T 6 45" />
              </svg>
            </div>
          </div>
        ))}
      </div>

      {/* Falling Confetti Particles Layer */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {confettiParticles.map((c) => (
          <div
            key={`confetti-${animationKey}-${c.id}`}
            className="absolute top-[-25px]"
            style={{
              left: `${c.left}%`,
              width: `${c.size}px`,
              height: c.isRound ? `${c.size}px` : `${c.size * 1.8}px`,
              backgroundColor: c.color,
              borderRadius: c.isRound ? '50%' : '2px',
              animation: `fallDown ${c.duration}s linear ${c.delay}s infinite`,
              transform: `rotate(${c.id * 35}deg)`,
            }}
          />
        ))}
      </div>

      {/* Android Celebration Banner Card (Centered / Lower Third) */}
      <div className="absolute inset-x-4 bottom-8 sm:bottom-12 flex justify-center pointer-events-none">
        <div className="pointer-events-auto w-full max-w-lg bg-white/95 backdrop-blur-md rounded-sm border-2 border-primary-container/25 shadow-2xl p-5 sm:p-6 flex flex-col gap-4 animate-in slide-in-from-bottom-8 duration-500">
          {/* Top Bar with action buttons */}
          <div className="flex items-center justify-end gap-1.5">
            {isToday && (
              <Button
                variant="custom"
                onClick={handleReplay}
                className="flex cursor-pointer items-center gap-1 rounded-sm px-2.5 py-1 text-[11px] font-bold text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary-container"
                title={t('dashboard:celebration.replayTitle')}
              >
                <Confetti size={14} weight="bold" />
                <span>{t('dashboard:celebration.replay')}</span>
              </Button>
            )}
            <Button
              variant="custom"
              onClick={onClose}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm text-outline transition-colors hover:bg-surface-container-low hover:text-on-surface"
              title={t('common:close')}
            >
              <X size={16} weight="bold" />
            </Button>
          </div>

          {isShared ? (
            <>
              <h3 className="flex items-center gap-2 text-base sm:text-lg font-extrabold leading-tight text-on-surface">
                <Cake
                  size={20}
                  weight="fill"
                  className="shrink-0 text-primary-container"
                />
                {greeting}
              </h3>
              <ul className="max-h-[38vh] divide-y divide-surface-container overflow-y-auto">
                {celebrants.map((person) => (
                  <li
                    key={person.id}
                    className="flex items-center gap-3 py-2.5"
                  >
                    <UserAvatar
                      avatarUrl={person.avatarUrl}
                      name={person.fullName}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-on-surface">
                        {person.fullName}
                        {person.id === currentUserId &&
                          ` (${t('dashboard:celebration.you')})`}
                      </p>
                      <CelebrantDetails celebrant={person} />
                    </div>
                    {person.id !== currentUserId && (
                      <WhatsAppWishLink celebrant={person} />
                    )}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <UserAvatar
                  avatarUrl={celebrant.avatarUrl}
                  name={celebrant.fullName}
                  size="lg"
                  className="ring-4 ring-primary-container/20 shadow-sm"
                />
                <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-primary-container text-white flex items-center justify-center shadow-xs border-2 border-white">
                  <Cake size={13} weight="fill" />
                </div>
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <h3 className="font-extrabold text-base sm:text-lg text-on-surface leading-tight">
                  {greeting}
                </h3>
                <CelebrantDetails celebrant={celebrant} />
              </div>
            </div>
          )}

          {message && (
            <div className="bg-surface-container-low rounded-sm p-3 border border-surface-container-highest text-xs text-on-surface-variant leading-relaxed italic">
              {message}
            </div>
          )}

          {!isShared && !isSelf && celebrant.phoneNumber && (
            <div className="flex items-center justify-end pt-3 border-t border-surface-container">
              <WhatsAppWishLink celebrant={celebrant} withLabel />
            </div>
          )}
        </div>
      </div>

      {/* Embedded Keyframes for Android-style physics */}
      <style>{`
        @keyframes floatUpward {
          0% {
            transform: translateY(0) scale(0.85);
            opacity: 0;
          }
          10% {
            opacity: 0.95;
          }
          85% {
            opacity: 0.95;
          }
          100% {
            transform: translateY(-120vh) scale(1.05);
            opacity: 0;
          }
        }

        @keyframes balloonWobble {
          0% {
            transform: rotate(-7deg) translateX(-12px);
          }
          100% {
            transform: rotate(7deg) translateX(12px);
          }
        }

        @keyframes fallDown {
          0% {
            transform: translateY(0) rotate(0deg);
            opacity: 1;
          }
          80% {
            opacity: 0.9;
          }
          100% {
            transform: translateY(110vh) rotate(720deg);
            opacity: 0;
          }
        }
      `}</style>
    </AppModal>
  );
};
