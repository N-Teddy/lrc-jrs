import type React from 'react';
import { Button } from './Button';

interface QueryErrorNoticeProps {
  message: string;
  retryLabel: string;
  onRetry: () => void;
}

export const QueryErrorNotice: React.FC<QueryErrorNoticeProps> = ({
  message,
  retryLabel,
  onRetry,
}) => (
  <div
    role="alert"
    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-error/30 bg-error-container px-4 py-3 text-sm text-on-error-container"
  >
    <p>{message}</p>
    <Button variant="outline" size="sm" type="button" onClick={onRetry}>
      {retryLabel}
    </Button>
  </div>
);
