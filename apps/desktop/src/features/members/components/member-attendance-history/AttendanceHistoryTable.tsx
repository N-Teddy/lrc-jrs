import { useTranslation } from '@jrs/client-core';
import { ActivityType, type IMemberAttendanceHistoryItem } from '@jrs/shared';
import { CheckCircle, Clock, MapPin } from '@phosphor-icons/react';
import type React from 'react';
import emptyAttendanceSvg from '../../../../assets/illustrations/empty-attendance.svg';
import { EmptyState, PaginationControl } from '../../../../components';
import { Button } from '../../../../components/Button';
import { formatDate, formatTime } from '../../../../shared/dates';
import { getActivityTypeConfig } from '../../../activities/utils/activity-ui.utils';
import {
  ATTENDANCE_HISTORY_PAGE_SIZE,
  getAttendanceStatusBadge,
} from './attendance-history.utils';

interface AttendanceHistoryTableProps {
  filteredItems: IMemberAttendanceHistoryItem[];
  totalRecords: number;
  paginatedItems: IMemberAttendanceHistoryItem[];
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  selectedHubFilter: string | null;
  onClearHubFilter: () => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
}

export const AttendanceHistoryTable: React.FC<AttendanceHistoryTableProps> = ({
  filteredItems,
  totalRecords,
  paginatedItems,
  page,
  totalPages,
  onPageChange,
  selectedHubFilter,
  onClearHubFilter,
  hasActiveFilters,
  onClearFilters,
}) => {
  const { t } = useTranslation(['members', 'common']);

  return (
    <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs overflow-hidden flex flex-col">
      <div className="px-6 py-4 border-b border-surface-container-highest flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-on-surface">
            {t(
              'members:attendance.historyTitle',
              'Gathering Attendance Records',
            )}
          </h3>
          <span className="px-2 py-0.5 rounded-sm bg-surface-container-low text-outline text-xs font-bold font-mono">
            {filteredItems.length} of {totalRecords}
          </span>
        </div>

        {selectedHubFilter && (
          <div className="flex items-center gap-1.5 text-xs text-outline">
            <span>
              {t(
                'members:attendance.filteredByHub',
                'Filtered by visited hub:',
              )}
            </span>
            <span className="font-bold text-primary-container font-mono">
              {
                filteredItems.find((item) => item.townId === selectedHubFilter)
                  ?.townName
              }
            </span>
            <Button
              variant="custom"
              type="button"
              onClick={onClearHubFilter}
              className="text-error hover:underline cursor-pointer"
            >
              {t('common:clear', '(Clear)')}
            </Button>
          </div>
        )}
      </div>

      {filteredItems.length === 0 ? (
        <EmptyState
          size="md"
          imageSrc={emptyAttendanceSvg}
          imageAlt={
            hasActiveFilters
              ? 'No matching attendance records'
              : 'No attendance records'
          }
          title={
            hasActiveFilters
              ? t(
                  'members:detail.attendance.noFilterMatches',
                  'No matching attendance records',
                )
              : t(
                  'members:detail.attendance.emptyTitle',
                  'No attendance records found',
                )
          }
          description={
            hasActiveFilters
              ? t(
                  'members:detail.attendance.noFilterMatchesDesc',
                  'Try adjusting your search keywords or filters.',
                )
              : t(
                  'members:detail.attendance.emptyDesc',
                  'No attendance records logged for this member yet.',
                )
          }
          primaryAction={
            hasActiveFilters
              ? {
                  label: t('common:clearFilters', 'Clear all filters'),
                  onClick: onClearFilters,
                }
              : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-surface-container-low/70 text-outline font-bold uppercase tracking-wider text-[11px] border-b border-surface-container-highest">
                <th className="py-3.5 px-6">
                  {t('members:attendance.colDate', 'Date & Schedule')}
                </th>
                <th className="py-3.5 px-6">
                  {t('members:attendance.colActivity', 'Gathering / Activity')}
                </th>
                <th className="py-3.5 px-6">
                  {t('members:attendance.colLocation', 'Location & Hub')}
                </th>
                <th className="py-3.5 px-6">
                  {t('members:attendance.colCheckIn', 'Check-In Time')}
                </th>
                <th className="py-3.5 px-6 text-right">
                  {t('members:attendance.colStatus', 'Attendance Status')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container">
              {paginatedItems.map((item: IMemberAttendanceHistoryItem) => {
                const typeConfig = getActivityTypeConfig(
                  item.activityType as ActivityType,
                );
                const statusBadge = getAttendanceStatusBadge(item.status);
                const StatusIcon = statusBadge.icon;
                const TypeIcon = typeConfig.icon;

                const formattedDate = formatDate(item.startDate, {
                  locale: 'en-GB',
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                });

                const formattedStartTime = formatTime(item.startDate, {
                  locale: 'en-GB',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                const formattedEndTime = formatTime(item.endDate, {
                  locale: 'en-GB',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                const formattedCheckIn = item.checkInTime
                  ? formatTime(item.checkInTime, {
                      locale: 'en-GB',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : null;

                return (
                  <tr
                    key={`${item.activityId}-${item.id}`}
                    className="hover:bg-surface-container-low/40 transition-colors"
                  >
                    {/* Date & Schedule */}
                    <td className="py-4 px-6 whitespace-nowrap">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-bold text-on-surface">
                          {formattedDate}
                        </span>
                        <span className="text-[11px] text-outline flex items-center gap-1 font-mono">
                          <Clock size={12} />
                          <span>
                            {formattedStartTime} - {formattedEndTime}
                          </span>
                        </span>
                      </div>
                    </td>

                    {/* Activity Title & Type */}
                    <td className="py-4 px-6">
                      <div className="flex flex-col gap-1 max-w-xs sm:max-w-md">
                        <span className="font-bold text-on-surface line-clamp-1">
                          {item.activityTitle}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold border ${typeConfig.badgeBg} ${typeConfig.badgeText} ${typeConfig.badgeBorder}`}
                          >
                            <TypeIcon size={12} weight="bold" />
                            <span>{typeConfig.label}</span>
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Location & Town */}
                    <td className="py-4 px-6">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-on-surface">
                            {item.townName || item.townCode}
                          </span>
                          {item.isExternal && (
                            <span className="px-1.5 py-0.5 rounded-sm bg-peach-container text-on-peach-container text-[9px] font-bold uppercase tracking-wider">
                              {t(
                                'members:attendance.externalHub',
                                'External Hub',
                              )}
                            </span>
                          )}
                        </div>
                        {item.venue && (
                          <span className="text-[11px] text-outline flex items-center gap-1 truncate max-w-xs">
                            <MapPin
                              size={12}
                              className="text-primary-container"
                            />
                            <span>{item.venue}</span>
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Check-In Time */}
                    <td className="py-4 px-6 whitespace-nowrap">
                      {formattedCheckIn ? (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-brand-secondary bg-secondary-container/40 px-2 py-0.5 rounded-sm">
                          <CheckCircle size={12} weight="fill" />
                          <span>{formattedCheckIn}</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-outline italic">
                          —
                        </span>
                      )}
                    </td>

                    {/* Status Badge */}
                    <td className="py-4 px-6 whitespace-nowrap text-right">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-sm text-xs font-bold border ${statusBadge.bg} ${statusBadge.text} ${statusBadge.border}`}
                      >
                        <StatusIcon size={14} weight="bold" />
                        <span>{statusBadge.label}</span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Attendance Pagination Footer */}
      {filteredItems.length > 0 && (
        <div className="p-4 bg-surface-container-low/70 border-t border-surface-container-highest flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-outline">
          <div>
            Showing {(page - 1) * ATTENDANCE_HISTORY_PAGE_SIZE + 1} to{' '}
            {Math.min(
              page * ATTENDANCE_HISTORY_PAGE_SIZE,
              filteredItems.length,
            )}{' '}
            of {filteredItems.length} records
          </div>
          <PaginationControl
            page={page}
            totalPages={totalPages}
            onPageChange={onPageChange}
            variant="white"
          />
        </div>
      )}
    </div>
  );
};
