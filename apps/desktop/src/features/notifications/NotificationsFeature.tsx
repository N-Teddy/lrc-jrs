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
  const { availableTowns, setActiveTownId } = useTownContext();

  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const [page, setPage] = useState(1);
  const {
    search: searchQuery,
    setSearch: setSearchQuery,
    filters,
    setFilter,
    reset: resetFilters,
    isFilterActive,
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
        label: t('notifications:allHubs', 'All Hubs'),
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
    page,
    limit: 100,
  });

  const markReadMutation = useMarkNotificationReadMutation();
  const markAllReadMutation = useMarkAllNotificationsReadMutation();

  const allNotifications = notificationsResponse?.data || [];
  const totalCount = notificationsResponse?.total || allNotifications.length;

  // Filter items by category, town, and search query
  const filteredNotifications = useMemo(() => {
    return allNotifications.filter((item) => {
      // 1. Category Filter
      if (selectedCategory !== NotificationCategoryFilter.All) {
        const entityType =
          item.resource?.entityType?.toUpperCase() ||
          item.action?.toUpperCase() ||
          '';
        switch (selectedCategory) {
          case NotificationCategoryFilter.Activity:
            if (
              !entityType.includes('ACTIVITY') ||
              entityType.includes('ATTENDANCE')
            )
              return false;
            break;
          case NotificationCategoryFilter.Attendance:
            if (!entityType.includes('ATTENDANCE')) return false;
            break;
          case NotificationCategoryFilter.Member:
            if (
              !entityType.includes('MEMBER') &&
              !entityType.includes('INTAKE')
            )
              return false;
            break;
          case NotificationCategoryFilter.Transfer:
            if (!entityType.includes('TRANSFER')) return false;
            break;
          case NotificationCategoryFilter.Security:
            if (
              !entityType.includes('ACCESS') &&
              !entityType.includes('PASSWORD') &&
              !entityType.includes('SETUP')
            )
              return false;
            break;
        }
      }

      // 2. Town Filter
      if (selectedTownFilter !== 'ALL') {
        const itemTown = item.townId || item.resource?.townId;
        if (!itemTown) return false;
        const matchesTown =
          itemTown === selectedTownFilter ||
          itemTown.toLowerCase() === selectedTownFilter.toLowerCase();
        if (!matchesTown) return false;
      }

      // 3. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const title = t(item.titleKey, {
          defaultValue: item.titleKey,
          ...(item.titleParams || {}),
        }).toLowerCase();
        const body = t(item.bodyKey, {
          defaultValue: item.bodyKey,
          ...(item.bodyParams || {}),
        }).toLowerCase();
        if (!title.includes(q) && !body.includes(q)) return false;
      }

      return true;
    });
  }, [allNotifications, selectedCategory, selectedTownFilter, searchQuery, t]);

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
      if (item.resource.townId) {
        const hasAccess = availableTowns.some(
          (town) =>
            town.id === item.resource?.townId ||
            town.code?.toLowerCase() === item.resource?.townId?.toLowerCase(),
        );
        if (hasAccess) {
          void setActiveTownId(item.resource.townId);
        }
      }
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
          <div
            role="alert"
            className="rounded-md border border-error/30 bg-error-container px-4 py-3 text-sm text-on-error-container"
          >
            {t(
              'notifications:loadFailed',
              notificationsResponse
                ? 'Could not refresh notifications. Showing the last loaded items.'
                : 'Notifications could not be loaded.',
            )}{' '}
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => refetch()}
            >
              {t('common:tryAgain', 'Try again')}
            </button>
          </div>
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
          <div
            role="alert"
            className="rounded-md border border-error/30 bg-error-container px-4 py-6 text-center text-sm text-on-error-container"
          >
            {t(
              'notifications:loadFailed',
              'Notifications could not be loaded.',
            )}{' '}
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => refetch()}
            >
              {t('common:tryAgain', 'Try again')}
            </button>
          </div>
        ) : filteredNotifications.length === 0 ? (
          /* Empty State */
          <EmptyState
            imageSrc={emptyNotificationsImg}
            imageAlt="No notifications"
            title={
              hasActiveFilters
                ? t('notifications:noResultsTitle', 'No notifications found')
                : activeTab === 'unread'
                  ? t('notifications:allCaughtUp', "You're all caught up!")
                  : t('notifications:noNotifications', 'No notifications yet')
            }
            description={
              hasActiveFilters
                ? t(
                    'notifications:noResultsSubtitle',
                    'Try adjusting your search query or category filters.',
                  )
                : activeTab === 'unread'
                  ? t(
                      'notifications:emptyUnreadSubtitle',
                      'All your notifications have been viewed.',
                    )
                  : t(
                      'notifications:emptySubtitle',
                      'Activity and community notices will appear here.',
                    )
            }
            primaryAction={
              hasActiveFilters
                ? {
                    label: t('notifications:clearFilters', 'Clear filters'),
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
        {notificationsResponse && notificationsResponse.totalPages > 1 && (
          <PaginationControl
            page={notificationsResponse.page}
            totalPages={notificationsResponse.totalPages}
            onPageChange={setPage}
            className="justify-center"
          />
        )}
      </div>
    </div>
  );
};
