import { useTranslation } from '@jrs/client-core';
import type React from 'react';
import { Button } from './Button';

export interface PaginationControlProps {
  page: number;
  totalPages: number;
  onPageChange: (newPage: number) => void;
  variant?: 'white' | 'cream';
  className?: string;
}

export const PaginationControl: React.FC<PaginationControlProps> = ({
  page,
  totalPages,
  onPageChange,
  variant = 'cream',
  className = '',
}) => {
  const { t } = useTranslation(['common']);

  if (totalPages <= 1) return null;

  const btnBg =
    variant === 'white'
      ? 'bg-white hover:bg-surface-container-low'
      : 'bg-surface-container-low hover:bg-surface-container';

  return (
    <div className={`flex items-center gap-1 ${className}`.trim()}>
      <Button
        variant="custom"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className={`px-2.5 py-1 rounded-sm ${btnBg} border border-surface-container-highest text-on-surface font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer`}
      >
        {t('common:prev') || 'Prev'}
      </Button>
      <span className="px-3 py-1 font-bold text-on-surface">
        {page} / {totalPages}
      </span>
      <Button
        variant="custom"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className={`px-2.5 py-1 rounded-sm ${btnBg} border border-surface-container-highest text-on-surface font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer`}
      >
        {t('common:next') || 'Next'}
      </Button>
    </div>
  );
};
