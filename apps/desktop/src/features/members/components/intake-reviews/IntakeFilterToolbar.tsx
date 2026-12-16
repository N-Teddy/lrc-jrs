import { useTranslation } from '@jrs/client-core';
import type { Gender } from '@jrs/shared';
import type React from 'react';
import {
  FilterToolbar,
  SearchInput,
  SegmentedTabs,
} from '../../../../components';
import { SortOrder } from '../../../../constants/enums';

interface IntakeFilterToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  genderFilter: 'ALL' | Gender;
  onGenderChange: (value: 'ALL' | Gender) => void;
  sortOrder: SortOrder;
  onSortChange: (value: SortOrder) => void;
}

export function IntakeFilterToolbar({
  searchQuery,
  onSearchChange,
  genderFilter,
  onGenderChange,
  sortOrder,
  onSortChange,
}: IntakeFilterToolbarProps): React.ReactElement {
  const { t } = useTranslation();

  return (
    <FilterToolbar
      actions={
        <>
          <SegmentedTabs
            tabs={[
              { id: 'ALL', label: t('members:intake.filterAll') },
              { id: 'MALE', label: t('members:intake.filterMale') },
              { id: 'FEMALE', label: t('members:intake.filterFemale') },
            ]}
            activeId={genderFilter}
            onChange={onGenderChange}
          />
          <SegmentedTabs
            tabs={[
              { id: SortOrder.Newest, label: t('members:intake.sortNewest') },
              { id: SortOrder.Oldest, label: t('members:intake.sortOldest') },
            ]}
            activeId={sortOrder}
            onChange={onSortChange}
          />
        </>
      }
    >
      <SearchInput
        value={searchQuery}
        onChange={onSearchChange}
        placeholder={t('members:intake.searchPlaceholder')}
      />
    </FilterToolbar>
  );
}
