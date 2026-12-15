import { useTranslation } from '@jrs/client-core';
import { WarningCircle } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';

interface AttendanceLoadErrorProps {
  onRetry: () => void;
  isRetrying: boolean;
}

export const AttendanceLoadError: React.FC<AttendanceLoadErrorProps> = ({
  onRetry,
  isRetrying,
}) => {
  const { t } = useTranslation(['activities', 'common']);

  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 p-10 text-center"
    >
      <WarningCircle size={28} className="text-error" />
      <p className="max-w-lg text-sm text-on-surface-variant">
        {t(
          'activities:roster.attendanceLoadError',
          'Saved attendance could not be loaded. Editing and finalizing are disabled until it loads.',
        )}
      </p>
      <Button
        variant="secondary"
        type="button"
        onClick={onRetry}
        disabled={isRetrying}
      >
        {isRetrying
          ? t('common:loading', 'Loading...')
          : t('common:retry', 'Retry')}
      </Button>
    </div>
  );
};
