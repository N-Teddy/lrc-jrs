import { useTranslation } from '@jrs/client-core';
import type React from 'react';
import { Button } from './Button';

interface QueryErrorNoticeProps {
  /** Defaults to a general "couldn't load" message. */
  message?: string;
  onRetry: () => void;
}

export const QueryErrorNotice: React.FC<QueryErrorNoticeProps> = ({
  message,
  onRetry,
}) => {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-error/30 bg-error-container px-4 py-3 text-sm text-on-error-container"
    >
      <p>{message ?? t('common:loadFailed')}</p>
      <Button variant="outline" size="sm" type="button" onClick={onRetry}>
        {t('common:retry')}
      </Button>
    </div>
  );
};
