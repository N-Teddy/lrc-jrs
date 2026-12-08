import { useTranslation } from '@jrs/client-core';
import { Funnel } from '@phosphor-icons/react';
import type React from 'react';
import {
  CustomSelect,
  SearchInput,
  type SelectOption,
} from '../../../components';
import { Button } from '../../../components/Button';
import { NotificationCategoryFilter } from '../../../constants/enums';

interface NotificationsFilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  activeTab: 'all' | 'unread';
  onTabChange: (tab: 'all' | 'unread') => void;
  totalCount: number;
  unreadCount: number;
  showTownFilter: boolean;
  townOptions: SelectOption<string>[];
  selectedTownFilter: string;
  onTownFilterChange: (value: string) => void;
  selectedCategory: NotificationCategoryFilter;
  onCategoryChange: (value: NotificationCategoryFilter) => void;
}

export const NotificationsFilterBar: React.FC<NotificationsFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  activeTab,
  onTabChange,
  totalCount,
  unreadCount,
  showTownFilter,
  townOptions,
  selectedTownFilter,
  onTownFilterChange,
  selectedCategory,
  onCategoryChange,
}) => {
  const { t } = useTranslation();

  const categoryChips: {
    id: NotificationCategoryFilter;
    label: string;
  }[] = [
    {
      id: NotificationCategoryFilter.All,
      label: t('notifications:all', 'All'),
    },
    {
      id: NotificationCategoryFilter.Activity,
      label: t('notifications:categories.activity', 'Activities'),
    },
    {
      id: NotificationCategoryFilter.Attendance,
      label: t('notifications:categories.attendance', 'Attendance'),
    },
    {
      id: NotificationCategoryFilter.Member,
      label: t('notifications:categories.member', 'Members'),
    },
    {
      id: NotificationCategoryFilter.Transfer,
      label: t('notifications:categories.transfer', 'Transfers'),
    },
    {
      id: NotificationCategoryFilter.Security,
      label: t('notifications:categories.security', 'Security'),
    },
  ];

  return (
    <div className="rounded-lg bg-white border border-surface-container-highest p-4 shadow-xs space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Search Box */}
        <SearchInput
          variant="overlay"
          value={searchQuery}
          onChange={onSearchChange}
          placeholder={t(
            'notifications:searchPlaceholder',
            'Search notifications by title or details...',
          )}
        />

        <div className="flex flex-wrap items-center gap-2">
          {/* Unread / All Segmented Switch */}
          <div className="flex items-center p-0.5 rounded-lg bg-surface-container-low border border-surface-container-highest">
            <Button
              variant="custom"
              type="button"
              onClick={() => onTabChange('all')}
              className={`py-1.5 px-3 rounded-md text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'all'
                  ? 'bg-white text-on-surface shadow-2xs'
                  : 'text-outline hover:text-on-surface'
              }`}
            >
              <span>{t('notifications:all', 'All')}</span>
              <span className="text-[10px] font-semibold opacity-70">
                ({totalCount})
              </span>
            </Button>
            <Button
              variant="custom"
              type="button"
              onClick={() => onTabChange('unread')}
              className={`py-1.5 px-3 rounded-md text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'unread'
                  ? 'bg-white text-primary-container shadow-2xs'
                  : 'text-outline hover:text-on-surface'
              }`}
            >
              <span>{t('notifications:unread', 'Unread')}</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-md bg-primary-container text-white text-[10px] font-bold">
                  {unreadCount}
                </span>
              )}
            </Button>
          </div>

          {/* Town Selector Filter (if multiple towns exist) */}
          {showTownFilter && (
            <CustomSelect<string>
              value={selectedTownFilter}
              onChange={onTownFilterChange}
              options={townOptions}
              size="sm"
              className="w-44"
              ariaLabel={t('notifications:allHubs', 'All Hubs')}
            />
          )}
        </div>
      </div>

      {/* Category Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 border-t border-surface-container">
        <span className="text-[11px] font-bold text-outline uppercase tracking-wider mr-1 flex items-center gap-1 shrink-0">
          <Funnel size={12} weight="bold" />
          <span>{t('notifications:filterCategory', 'Category:')}</span>
        </span>
        {categoryChips.map((chip) => {
          const isSelected = selectedCategory === chip.id;
          return (
            <Button
              variant="custom"
              key={chip.id}
              type="button"
              onClick={() => onCategoryChange(chip.id)}
              className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer shrink-0 ${
                isSelected
                  ? 'bg-primary-container text-white shadow-2xs'
                  : 'bg-surface-container-low hover:bg-[#f2e6e0] text-on-surface-variant border border-surface-container-highest'
              }`}
            >
              {chip.label}
            </Button>
          );
        })}
      </div>
    </div>
  );
};
