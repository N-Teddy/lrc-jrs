import { useTownContext, useTranslation } from '@jrs/client-core';
import type { NotificationCategory } from '@jrs/shared';
import type React from 'react';
import {
  CustomSelect,
  FilterToolbar,
  SearchInput,
  SegmentedTabs,
} from '../../../components';

export interface NotificationFilters extends Record<string, unknown> {
  status: 'all' | 'unread';
  category: 'ALL' | NotificationCategory;
  /** A town's ID, or `ALL`. */
  townId: string;
}

interface NotificationsFilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  filters: NotificationFilters;
  onFilterChange: <K extends 'status' | 'category' | 'townId'>(
    key: K,
    value: NotificationFilters[K],
  ) => void;
  unreadCount: number;
}

export function NotificationsFilterBar({
  search,
  onSearchChange,
  filters,
  onFilterChange,
  unreadCount,
}: NotificationsFilterBarProps): React.ReactElement {
  const { t } = useTranslation();
  const { availableTowns } = useTownContext();

  return (
    <FilterToolbar
      actions={
        <SegmentedTabs
          tabs={[
            { id: 'all', label: t('notifications:all') },
            {
              id: 'unread',
              label: t('notifications:unread'),
              count: unreadCount || undefined,
              isUrgent: true,
            },
          ]}
          activeId={filters.status}
          onChange={(status) => onFilterChange('status', status)}
        />
      }
    >
      <SearchInput
        value={search}
        onChange={onSearchChange}
        maxLength={100}
        placeholder={t('notifications:searchPlaceholder')}
      />
      <CustomSelect<NotificationFilters['category']>
        value={filters.category}
        onChange={(category) => onFilterChange('category', category)}
        options={[
          { value: 'ALL', label: t('notifications:allCategories') },
          { value: 'ACTIVITY', label: t('notifications:categories.activity') },
          {
            value: 'ATTENDANCE',
            label: t('notifications:categories.attendance'),
          },
          { value: 'MEMBER', label: t('notifications:categories.member') },
          { value: 'TRANSFER', label: t('notifications:categories.transfer') },
          { value: 'SECURITY', label: t('notifications:categories.security') },
        ]}
        ariaLabel={t('notifications:allCategories')}
      />
      {availableTowns.length > 1 && (
        <CustomSelect
          value={filters.townId}
          onChange={(townId) => onFilterChange('townId', townId)}
          options={[
            { value: 'ALL', label: t('notifications:allHubs') },
            ...availableTowns.map((town) => ({
              value: town.id,
              label: `${town.name} (${town.code})`,
            })),
          ]}
          ariaLabel={t('notifications:allHubs')}
        />
      )}
    </FilterToolbar>
  );
}
