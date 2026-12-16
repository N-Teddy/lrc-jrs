import {
  type INotification,
  type NotificationResource,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
  useTownContext,
  useTranslation,
  useUnreadNotificationCountQuery,
} from '@jrs/client-core';
import { Buildings } from '@phosphor-icons/react';
import type React from 'react';
import { useMemo, useState } from 'react';
import emptyNotificationsImg from '../../assets/illustrations/empty-notifications.jpg';
import {
  EmptyState,
  PaginationControl,
  type SelectOption,
} from '../../components';
import { getNotificationText } from '../../components/notifications/notification-bell.utils';
import { QueryErrorNotice } from '../../components/QueryErrorNotice';
import { NotificationCategoryFilter } from '../../constants/enums';
import { useFilterState } from '../../shared/filtering';
import { NotificationGroup } from './components/NotificationGroup';
import { NotificationsFilterBar } from './components/NotificationsFilterBar';
import { NotificationsHeader } from './components/NotificationsHeader';
import { groupNotificationsByDate } from './components/notifications.utils';

interface NotificationsFeatureProps {
  onNavigateToResource?: (resource: NotificationResource) => void;
}

export const NotificationsFeature: React.FC<NotificationsFeatureProps> = ({
  onNavigateToResource,
}) => {
  const { t } = useTranslation();
  const { availableTowns } = useTownContext();

  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const {
    search: searchQuery,
    setSearch: setSearchQuery,
    filters,
    setFilter,
    reset: resetFilters,
    isFilterActive,
    page,
    setPage,
  } = useFilterState<{
    selectedCategory: NotificationCategoryFilter;
    selectedTownFilter: string;
  }>({
    filters: {
      selectedCategory: NotificationCategoryFilter.All,
      selectedTownFilter: 'ALL',
    },
    search: '',
  });
  const { selectedCategory, selectedTownFilter } = filters;
  const setSelectedCategory = (v: NotificationCategoryFilter) =>
    setFilter('selectedCategory', v);
  const setSelectedTownFilter = (v: string) =>
    setFilter('selectedTownFilter', v);

  const townOptions: SelectOption<string>[] = useMemo(() => {
    return [
      {
        value: 'ALL',
        label: t('notifications:allHubs'),
        icon: Buildings,
      },
      ...availableTowns.map((town) => ({
        value: town.id,
        label: `${town.name} (${town.code})`,
        icon: Buildings,
      })),
    ];
  }, [availableTowns, t]);

  // Queries & Mutations
  const { data: unreadCount = 0 } = useUnreadNotificationCountQuery();
  const {
    data: notificationsResponse,
    isLoading,
    isError: isNotificationsError,
    refetch,
    isRefetching,
  } = useNotificationsQuery({
    unreadOnly: activeTab === 'unread',
    category: selectedCategory === 'ALL' ? undefined : selectedCategory,
    townId: selectedTownFilter === 'ALL' ? undefined : selectedTownFilter,
    page,
    limit: 100,
  });

  const markReadMutation = useMarkNotificationReadMutation();
  const markAllReadMutation = useMarkAllNotificationsReadMutation();

  const allNotifications = notificationsResponse?.data || [];
  const totalCount = notificationsResponse?.total || allNotifications.length;

  // The server stores keys, not the translated text, so it can't search in it.
  const filteredNotifications = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return allNotifications;
    return allNotifications.filter((item) => {
      const { title, body } = getNotificationText(item, t);
      return `${title} ${body}`.toLowerCase().includes(query);
    });
  }, [allNotifications, searchQuery, t]);

  // Grouping into chronological sections: Today, Yesterday, Earlier This Week, Older
  const groupedNotifications = useMemo(
    () => groupNotificationsByDate(filteredNotifications, t),
    [filteredNotifications, t],
  );

  const handleNotificationClick = (item: INotification) => {
    if (!item.read) {
      markReadMutation.mutate(item._id);
    }

    if (item.resource && onNavigateToResource) {
      onNavigateToResource(item.resource);
    }
  };

  const hasActiveFilters =
    Boolean(searchQuery) ||
    isFilterActive('selectedCategory') ||
    isFilterActive('selectedTownFilter');

  return (
    <div className="w-full space-y-6">
      {/* 1. Header Overview Banner */}
      <NotificationsHeader
        unreadCount={unreadCount}
        onRefresh={() => refetch()}
        isRefetching={isRefetching}
        onMarkAllRead={() => markAllReadMutation.mutate()}
        isMarkAllPending={markAllReadMutation.isPending}
      />

      {/* 2. Search, Status Tabs, and Filtering Toolbar */}
      <NotificationsFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          setPage(1);
        }}
        totalCount={totalCount}
        unreadCount={unreadCount}
        showTownFilter={availableTowns.length > 1}
        townOptions={townOptions}
        selectedTownFilter={selectedTownFilter}
        onTownFilterChange={setSelectedTownFilter}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
      />

      {/* 3. Notification Feed */}
      <div className="space-y-6">
        {isNotificationsError && notificationsResponse && (
          <QueryErrorNotice
            message={t('notifications:refreshFailed')}
            onRetry={() => void refetch()}
          />
        )}
        {isLoading ? (
          /* Shimmer Skeleton rows */
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="p-4 rounded-lg bg-white border border-surface-container-highest flex items-start gap-3.5 animate-pulse"
              >
                <div className="w-10 h-10 rounded-lg bg-[#f2ede9] shrink-0" />
                <div className="flex-1 space-y-2.5">
                  <div className="h-4 bg-[#f2ede9] rounded-md w-1/4" />
                  <div className="h-3.5 bg-[#f7f2ef] rounded-md w-3/4" />
                  <div className="h-3 bg-[#f7f2ef] rounded-md w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : isNotificationsError && !notificationsResponse ? (
          <QueryErrorNotice
            message={t('notifications:loadFailed')}
            onRetry={() => void refetch()}
          />
        ) : filteredNotifications.length === 0 ? (
          /* Empty State */
          <EmptyState
            imageSrc={emptyNotificationsImg}
            title={
              hasActiveFilters
                ? t('notifications:noResultsTitle')
                : activeTab === 'unread'
                  ? t('notifications:allCaughtUp')
                  : t('notifications:noNotifications')
            }
            description={
              hasActiveFilters
                ? t('notifications:noResultsSubtitle')
                : activeTab === 'unread'
                  ? t('notifications:emptyUnreadSubtitle')
                  : t('notifications:emptySubtitle')
            }
            primaryAction={
              hasActiveFilters
                ? {
                    label: t('notifications:clearFilters'),
                    onClick: resetFilters,
                  }
                : undefined
            }
          />
        ) : (
          /* Chronologically Grouped Notification Cards */
          groupedNotifications.map((group) => (
            <NotificationGroup
              key={group.label}
              group={group}
              availableTowns={availableTowns}
              onItemClick={handleNotificationClick}
              onMarkRead={(id) => markReadMutation.mutate(id)}
            />
          ))
        )}
        {searchQuery.trim() &&
          notificationsResponse &&
          notificationsResponse.totalPages > 1 && (
            <p className="text-center text-xs text-outline">
              {t('notifications:searchThisPage', {
                count: allNotifications.length,
              })}
            </p>
          )}
        {notificationsResponse && notificationsResponse.totalPages > 1 && (
          <div className="self-center">
            <PaginationControl
              page={notificationsResponse.page}
              totalPages={notificationsResponse.totalPages}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>
    </div>
  );
};
