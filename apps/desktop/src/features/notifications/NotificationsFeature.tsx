import {
  type INotification,
  type NotificationResource,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
  useTranslation,
  useUnreadNotificationCountQuery,
} from '@jrs/client-core';
import { ArrowsClockwise, Checks } from '@phosphor-icons/react';
import type React from 'react';
import emptyNotificationsImg from '../../assets/illustrations/empty-notifications.jpg';
import { EmptyState, PaginationControl } from '../../components';
import { Button } from '../../components/Button';
import { PageHeader } from '../../components/PageHeader';
import { QueryErrorNotice } from '../../components/QueryErrorNotice';
import { matchesSearch, useFilterState } from '../../shared/filtering';
import {
  NotificationCard,
  NotificationSkeletons,
} from './components/NotificationCard';
import {
  type NotificationFilters,
  NotificationsFilterBar,
} from './components/NotificationsFilterBar';
import {
  getNotificationText,
  groupNotificationsByDate,
} from './utils/notification.utils';

interface NotificationsFeatureProps {
  onNavigateToResource?: (resource: NotificationResource) => void;
}

export function NotificationsFeature({
  onNavigateToResource,
}: NotificationsFeatureProps): React.ReactElement {
  const { t } = useTranslation();
  const { search, setSearch, filters, setFilter, reset, page, setPage } =
    useFilterState<NotificationFilters>({
      filters: { status: 'all', category: 'ALL', townId: 'ALL' },
    });
  const { status, category, townId } = filters;

  const { data: unreadCount = 0 } = useUnreadNotificationCountQuery();
  const { data, isError, isLoading, isRefetching, refetch } =
    useNotificationsQuery({
      unreadOnly: status === 'unread',
      category: category === 'ALL' ? undefined : category,
      townId: townId === 'ALL' ? undefined : townId,
      page,
      limit: 100,
    });
  const markRead = useMarkNotificationReadMutation();
  const markAllRead = useMarkAllNotificationsReadMutation();

  // The server stores keys, not the translated text, so it can't search in it.
  const notifications = (data?.data ?? []).filter((item) => {
    const { title, body } = getNotificationText(item, t);
    return matchesSearch(`${title} ${body}`, search.trim());
  });
  const hasActiveFilters =
    Boolean(search) || category !== 'ALL' || townId !== 'ALL';
  const emptyTexts = hasActiveFilters
    ? ['notifications:noResultsTitle', 'notifications:noResultsSubtitle']
    : status === 'unread'
      ? ['notifications:allCaughtUp', 'notifications:emptyUnreadSubtitle']
      : ['notifications:noNotifications', 'notifications:emptySubtitle'];

  const handleOpen = (item: INotification) => {
    if (!item.read) markRead.mutate(item._id);
    if (item.resource) onNavigateToResource?.(item.resource);
  };

  return (
    <div className="w-full flex flex-col gap-6">
      <PageHeader
        title={t('notifications:pageTitle')}
        subtitle={t('notifications:pageSubtitle')}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => void refetch()}
              disabled={isRefetching}
            >
              <ArrowsClockwise
                size={15}
                weight="bold"
                className={isRefetching ? 'animate-spin' : ''}
              />
              {t('common:refresh')}
            </Button>
            {unreadCount > 0 && (
              <Button
                onClick={() => markAllRead.mutate()}
                loading={markAllRead.isPending}
              >
                {!markAllRead.isPending && <Checks size={16} weight="bold" />}
                {t('notifications:markAllRead')}
              </Button>
            )}
          </div>
        }
      />

      <NotificationsFilterBar
        search={search}
        onSearchChange={setSearch}
        filters={filters}
        onFilterChange={setFilter}
        unreadCount={unreadCount}
      />

      {isError && (
        <QueryErrorNotice
          message={t(
            data ? 'notifications:refreshFailed' : 'notifications:loadFailed',
          )}
          onRetry={() => void refetch()}
        />
      )}

      {isLoading ? (
        <NotificationSkeletons />
      ) : (
        data &&
        notifications.length === 0 && (
          <EmptyState
            imageSrc={emptyNotificationsImg}
            title={t(emptyTexts[0])}
            description={t(emptyTexts[1])}
            primaryAction={
              hasActiveFilters
                ? { label: t('common:clearFilters'), onClick: reset }
                : undefined
            }
          />
        )
      )}

      {groupNotificationsByDate(notifications, t).map((group) => (
        <section key={group.label} className="space-y-2">
          <div className="flex items-center gap-2 px-0.5">
            <h3 className="text-[10px] font-black uppercase tracking-[0.14em] text-on-surface-variant">
              {group.label}
            </h3>
            <span className="rounded-sm border border-surface-container-highest bg-white px-1.5 py-0.5 text-[10px] font-bold text-outline">
              {group.items.length}
            </span>
            <div className="h-px flex-1 bg-surface-container-highest" />
          </div>
          {group.items.map((item) => (
            <NotificationCard
              key={item._id}
              item={item}
              onOpen={handleOpen}
              onMarkRead={(id) => markRead.mutate(id)}
            />
          ))}
        </section>
      ))}

      {data && data.totalPages > 1 && (
        <div className="self-center flex flex-col items-center gap-2">
          {search.trim() && (
            <p className="text-xs text-outline">
              {t('notifications:searchThisPage', { count: data.data.length })}
            </p>
          )}
          <PaginationControl
            page={page}
            totalPages={data.totalPages}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
