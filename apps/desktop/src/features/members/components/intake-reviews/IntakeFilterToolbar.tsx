import { useTranslation } from '@jrs/client-core';
import type { Gender } from '@jrs/shared';
import type React from 'react';
import { SearchInput } from '../../../../components';
import { Button } from '../../../../components/Button';
import { SortOrder } from '../../../../constants/enums';

interface IntakeFilterToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  genderFilter: 'ALL' | Gender;
  onGenderChange: (value: 'ALL' | Gender) => void;
  sortOrder: SortOrder;
  onSortChange: (value: SortOrder) => void;
}

export const IntakeFilterToolbar: React.FC<IntakeFilterToolbarProps> = ({
  searchQuery,
  onSearchChange,
  genderFilter,
  onGenderChange,
  sortOrder,
  onSortChange,
}) => {
  const { t } = useTranslation();

  return (
    <div className="bg-white rounded-sm border border-surface-container-highest shadow-xs p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
      {/* Search Input */}
      <SearchInput
        value={searchQuery}
        onChange={onSearchChange}
        placeholder={t(
          'members:intake.searchPlaceholder',
          'Search applicants by name, phone, or note...',
        )}
      />

      {/* Gender & Sort Controls */}
      <div className="flex items-center gap-2 flex-wrap justify-between sm:justify-end">
        {/* Gender Filter Pills */}
        <div className="flex items-center h-10 p-1 bg-surface-container-low rounded-sm border border-surface-container-highest text-xs font-semibold text-outline">
          <Button
            variant="custom"
            type="button"
            onClick={() => onGenderChange('ALL')}
            className={`h-full px-3 flex items-center justify-center rounded-sm transition-all cursor-pointer ${
              genderFilter === 'ALL'
                ? 'bg-white text-primary-container shadow-xs font-bold'
                : 'hover:text-on-surface'
            }`}
          >
            {t('members:intake.filterAll', 'All')}
          </Button>
          <Button
            variant="custom"
            type="button"
            onClick={() => onGenderChange('MALE')}
            className={`h-full px-3 flex items-center justify-center rounded-sm transition-all cursor-pointer ${
              genderFilter === 'MALE'
                ? 'bg-white text-primary-container shadow-xs font-bold'
                : 'hover:text-on-surface'
            }`}
          >
            {t('members:intake.filterMale', 'Male')}
          </Button>
          <Button
            variant="custom"
            type="button"
            onClick={() => onGenderChange('FEMALE')}
            className={`h-full px-3 flex items-center justify-center rounded-sm transition-all cursor-pointer ${
              genderFilter === 'FEMALE'
                ? 'bg-white text-primary-container shadow-xs font-bold'
                : 'hover:text-on-surface'
            }`}
          >
            {t('members:intake.filterFemale', 'Female')}
          </Button>
        </div>

        {/* Sort Order Selector */}
        <div className="flex items-center h-10 p-1 bg-surface-container-low rounded-sm border border-surface-container-highest text-xs font-semibold text-outline">
          <Button
            variant="custom"
            type="button"
            onClick={() => onSortChange(SortOrder.Newest)}
            className={`h-full px-3 flex items-center justify-center rounded-sm transition-all cursor-pointer ${
              sortOrder === SortOrder.Newest
                ? 'bg-white text-primary-container shadow-xs font-bold'
                : 'hover:text-on-surface'
            }`}
          >
            {t('members:intake.sortNewest', 'Newest')}
          </Button>
          <Button
            variant="custom"
            type="button"
            onClick={() => onSortChange(SortOrder.Oldest)}
            className={`h-full px-3 flex items-center justify-center rounded-sm transition-all cursor-pointer ${
              sortOrder === SortOrder.Oldest
                ? 'bg-white text-primary-container shadow-xs font-bold'
                : 'hover:text-on-surface'
            }`}
          >
            {t('members:intake.sortOldest', 'Oldest')}
          </Button>
        </div>
      </div>
    </div>
  );
};
