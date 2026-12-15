import { useTranslation } from '@jrs/client-core';
import { ArrowCircleUp } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../components/Button';

interface UpdateAvailableBannerProps {
  version: string | null;
  onOpen?: () => void;
}

export const UpdateAvailableBanner: React.FC<UpdateAvailableBannerProps> = ({
  version,
  onOpen,
}) => {
  const { t } = useTranslation();
  if (!version) return null;

  return (
    <section
      aria-label={t('dashboard:updateBannerTitle', 'Update available')}
      className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-peach-border bg-on-primary-container px-4 py-3 shadow-xs"
    >
      <div className="flex items-center gap-3">
        <ArrowCircleUp
          size={22}
          weight="fill"
          className="shrink-0 text-primary-container"
        />
        <div>
          <h2 className="text-sm font-bold text-on-surface">
            {t('dashboard:updateBannerTitle', 'Update available')} · v{version}
          </h2>
          <p className="text-xs text-on-surface-variant">
            {t(
              'dashboard:updateBannerBody',
              'Read what changed and install the latest version.',
            )}
          </p>
        </div>
      </div>
      <Button type="button" size="sm" onClick={onOpen} disabled={!onOpen}>
        {t('dashboard:viewUpdate', 'View update')}
      </Button>
    </section>
  );
};
