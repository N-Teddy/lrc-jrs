import { useTranslation } from '@jrs/client-core';
import { ArrowCounterClockwise } from '@phosphor-icons/react';
import type React from 'react';
import { Fragment, useEffect } from 'react';
import Skeleton from 'react-loading-skeleton';
import { type TableGridViewMode, ViewMode } from '../constants/enums';
import { EmptyState, type EmptyStateAction } from './EmptyState';
import { PageFooter } from './PaginationControl';
import { QueryErrorNotice } from './QueryErrorNotice';
import { AppSkeletonTheme, CardGridSkeleton } from './skeletons';

const SKELETON_COUNT = 8;

interface RecordListProps<T extends { id: string }> {
  /** The server's answer for this page. */
  query: {
    data?: { items: T[]; total: number };
    isError: boolean;
    isPaused: boolean;
    refetch: () => unknown;
  };
  page: number;
  limit: number;
  onPageChange: (page: number) => void;
  view?: TableGridViewMode;
  /** Headings of the table. The last one is above the row's actions. */
  columns: string[];
  /** One `<tr>`. */
  renderRow: (record: T) => React.ReactElement;
  renderCard?: (record: T) => React.ReactElement;
  image: string;
  empty: { title: string; description: string; action?: EmptyStateAction };
  noMatch: { title: string; description: string };
  /** Only given while a search or a filter is on. */
  onClearFilters?: () => void;
}

/** A page of records as a table or as cards, with its loading, failed and empty states. */
export function RecordList<T extends { id: string }>({
  query,
  page,
  limit,
  onPageChange,
  view = ViewMode.Table,
  columns,
  renderRow,
  renderCard,
  image,
  empty,
  noMatch,
  onClearFilters,
}: RecordListProps<T>): React.ReactElement {
  const { t } = useTranslation();
  const { data } = query;
  const failed = query.isError || (!data && query.isPaused);

  // Deleting the last record of a page leaves that page empty.
  const lastPage = data ? Math.max(1, Math.ceil(data.total / limit)) : page;
  useEffect(() => {
    if (page > lastPage) onPageChange(lastPage);
  }, [page, lastPage, onPageChange]);

  const notice = failed && (
    <QueryErrorNotice onRetry={() => void query.refetch()} />
  );

  if (!data) {
    if (notice) return notice;
    return view === ViewMode.Grid ? (
      <CardGridSkeleton cardCount={SKELETON_COUNT} />
    ) : (
      <AppSkeletonTheme>
        <TableFrame columns={columns}>
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <SkeletonRow key={index} columnCount={columns.length} />
          ))}
        </TableFrame>
      </AppSkeletonTheme>
    );
  }

  if (data.items.length === 0) {
    return (
      <>
        {notice}
        <EmptyState
          imageSrc={image}
          {...(onClearFilters ? noMatch : empty)}
          primaryAction={
            onClearFilters
              ? {
                  label: t('common:clearFilters'),
                  icon: <ArrowCounterClockwise size={15} weight="bold" />,
                  onClick: onClearFilters,
                }
              : empty.action
          }
        />
      </>
    );
  }

  const footer = (className: string) => (
    <PageFooter
      page={page}
      limit={limit}
      total={data.total}
      onPageChange={onPageChange}
      className={className}
    />
  );

  return (
    <>
      {notice}
      {view === ViewMode.Grid && renderCard ? (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {data.items.map((record) => (
              <Fragment key={record.id}>{renderCard(record)}</Fragment>
            ))}
          </div>
          {footer('bg-white rounded-xl border shadow-xs')}
        </div>
      ) : (
        <TableFrame
          columns={columns}
          footer={footer('bg-surface-container-low border-t')}
        >
          {data.items.map((record) => (
            <Fragment key={record.id}>{renderRow(record)}</Fragment>
          ))}
        </TableFrame>
      )}
    </>
  );
}

function TableFrame({
  columns,
  footer,
  children,
}: {
  columns: string[];
  footer?: React.ReactNode;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs overflow-hidden flex flex-col">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-surface-container-low border-b border-surface-container-highest text-outline text-[11px] font-bold uppercase tracking-wider">
              {columns.map((column) => (
                <th key={column} className="py-3 px-4 last:text-right">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="text-xs text-on-surface divide-y divide-surface-container">
            {children}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}

function SkeletonRow({
  columnCount,
}: {
  columnCount: number;
}): React.ReactElement {
  return (
    <tr>
      <td className="py-3 px-4">
        <div className="flex items-center gap-3">
          <Skeleton circle width={38} height={38} />
          <div className="flex flex-col gap-1.5">
            <Skeleton width={140} height={14} />
            <Skeleton width={90} height={11} />
          </div>
        </div>
      </td>
      {Array.from({ length: columnCount - 2 }, (_, index) => (
        <td key={index} className="py-3 px-4">
          <Skeleton width={90} height={16} />
        </td>
      ))}
      <td className="py-3 px-4 text-right">
        <Skeleton width={30} height={30} borderRadius={6} />
      </td>
    </tr>
  );
}
