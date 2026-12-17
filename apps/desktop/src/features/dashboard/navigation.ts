import { type NotificationResource, UserRole } from '@jrs/shared';
import {
  ActivityDetailTab,
  MemberDetailTab,
  MemberSubTab,
} from '../../constants/enums';

export type DashboardTabId =
  | 'dashboard'
  | 'members'
  | 'activities'
  | 'transfers'
  | 'reports'
  | 'notifications';

/** A section of the app, and what it should open first. */
export interface Destination {
  tab: DashboardTabId;
  memberSubTab?: MemberSubTab;
  memberId?: string;
  memberTab?: MemberDetailTab;
  activityId?: string;
  activityTab?: ActivityDetailTab;
  search?: string;
}

// The names that the server uses. Others open the overview.
const ACTIVITY_TABS: Record<string, ActivityDetailTab> = {
  attendance: ActivityDetailTab.Attendance,
  'audit-log': ActivityDetailTab.History,
  history: ActivityDetailTab.History,
  report: ActivityDetailTab.Report,
};

/** Where a notification or a search result leads. */
export function destinationOf({
  entityType,
  entityId,
  subTab = '',
  metadata,
}: NotificationResource): Destination {
  const search =
    typeof metadata?.searchTerm === 'string' ? metadata.searchTerm : undefined;

  switch (entityType) {
    case 'ACTIVITY':
      return {
        tab: 'activities',
        activityId: entityId,
        activityTab: ACTIVITY_TABS[subTab],
      };
    case 'ATTENDANCE':
      return {
        tab: 'activities',
        activityId: entityId,
        activityTab: ActivityDetailTab.Attendance,
      };
    case 'REPORT':
      return entityId
        ? {
            tab: 'activities',
            activityId: entityId,
            activityTab: ActivityDetailTab.Report,
          }
        : { tab: 'reports' };
    case 'DRIVE_FILE':
      return { tab: 'reports' };
    case 'MEMBER':
      return {
        tab: 'members',
        memberId: entityId,
        memberTab: subTab === 'access' ? MemberDetailTab.Access : undefined,
      };
    case 'INTAKE':
      return { tab: 'members', memberSubTab: MemberSubTab.Reviews, search };
    case 'ACCESS':
      return { tab: 'members', memberSubTab: MemberSubTab.Access };
    case 'TOWN_TRANSFER':
      return { tab: 'transfers', search };
    default:
      return { tab: 'dashboard' };
  }
}

/** Sections only some roles may open. The others are open to everyone. */
const RESTRICTED_TABS: Partial<Record<DashboardTabId, readonly UserRole[]>> = {
  // Members read their own town's transfers and files; only leaders write.
  transfers: [UserRole.AP, UserRole.PC, UserRole.MEMBER],
  reports: [UserRole.AP, UserRole.PC, UserRole.MEMBER],
};

/** Whether someone with this role may open the section. */
export function canOpenTab(
  role: UserRole | undefined,
  tab: DashboardTabId,
): boolean {
  const roles = RESTRICTED_TABS[tab];
  return !roles || (role !== undefined && roles.includes(role));
}
