import { useTranslation } from '@jrs/client-core';
import type React from 'react';
import { Button } from './Button';

interface PaginationControlProps {
  page: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
}

/** Previous and next buttons. Nothing when there is only one page. */
export function PaginationControl({
  page,
  totalPages,
  onPageChange,
}: PaginationControlProps): React.ReactElement | null {
  const { t } = useTranslation();

  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center gap-1 text-xs">
      <Button
        variant="outline"
        size="sm"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        {t('common:prev')}
      </Button>
      <span className="px-3 py-1 font-bold text-on-surface">
        {page} / {totalPages}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        {t('common:next')}
      </Button>
    </div>
  );
}

interface PageFooterProps {
  page: number;
  limit: number;
  total: number;
  onPageChange: (newPage: number) => void;
  className?: string;
}

/** "11–20 of 34" and the page buttons, below a list. Nothing when there is only one page. */
export function PageFooter({
  page,
  limit,
  total,
  onPageChange,
  className = '',
}: PageFooterProps): React.ReactElement | null {
  const { t } = useTranslation();

  if (total <= limit) return null;

  return (
    <div
      className={`p-4 border-surface-container-highest flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-outline ${className}`}
    >
      <span>
        {t('common:showingRange', {
          start: (page - 1) * limit + 1,
          end: Math.min(page * limit, total),
          total,
        })}
      </span>
      <PaginationControl
        page={page}
        totalPages={Math.ceil(total / limit)}
        onPageChange={onPageChange}
      />
    </div>
  );
}
