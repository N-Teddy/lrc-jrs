import {
  queryKeys,
  useQueryClient,
  useTownContext,
  useTranslation,
} from '@jrs/client-core';
import type { IAuthUser, NotificationResource } from '@jrs/shared';
import { motion } from 'motion/react';
import type React from 'react';
import { lazy, Suspense, useState } from 'react';
import { ChangePasswordModal } from '../../auth';
import { getDesktopPreferences } from '../../settings/preferences';
import { SettingsModal } from '../../settings/SettingsModal';
import { UpdateAvailableBanner } from '../../updater/UpdateAvailableBanner';
import {
  canOpenTab,
  type DashboardTabId,
  type Destination,
  destinationOf,
} from '../navigation';
import { BirthdayGreeting } from './BirthdayGreeting';
import { DashboardOverview } from './DashboardOverview';
import { ExternalTownNotice } from './ExternalTownNotice';
import { Header } from './Header';
import { HubSwitcherModal } from './HubSwitcherModal';
import { Sidebar } from './Sidebar';
import { StatusFooter } from './StatusFooter';

const ActivitiesFeature = lazy(() =>
  import('../../activities').then((module) => ({
    default: module.ActivitiesFeature,
  })),
);
const DriveExplorerFeature = lazy(() =>
  import('../../drive').then((module) => ({
    default: module.DriveExplorerFeature,
  })),
);
const MembersFeature = lazy(() =>
  import('../../members').then((module) => ({
    default: module.MembersFeature,
  })),
);
const NotificationsFeature = lazy(() =>
  import('../../notifications').then((module) => ({
    default: module.NotificationsFeature,
  })),
);
const TransfersFeature = lazy(() =>
  import('../../transfers').then((module) => ({
    default: module.TransfersFeature,
  })),
);

interface DashboardLayoutProps {
  user: IAuthUser;
  onSwitchRegion: () => void;
  hasMultiTownAccess: boolean;
  /** Set when a newer version can be installed. */
  updateVersion: string | undefined;
  onOpenWhatsNew: () => void;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  user,
  onSwitchRegion,
  hasMultiTownAccess,
  updateVersion,
  onOpenWhatsNew,
}) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { activeTown, availableTowns, setActiveTownId } = useTownContext();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [openWindow, setOpenWindow] = useState<
    'towns' | 'settings' | 'password' | null
  >(null);
  const closeWindow = () => setOpenWindow(null);
  const toggleSidebar = () => setIsSidebarCollapsed((previous) => !previous);

  // Every visit gets its own number. It is part of the section's key, so going
  // to the section that is already open takes it back to its start.
  // `townId` is the town the visit was made for.
  const [place, setPlace] = useState<
    Destination & { visit: number; townId?: string }
  >(() => {
    // A page saved before the role changed may no longer be allowed.
    const startupPage = getDesktopPreferences().startupPage;
    return {
      tab: canOpenTab(user.role, startupPage) ? startupPage : 'dashboard',
      visit: 0,
    };
  });
  const navigate = (destination: Destination, townId = activeTown?.id) =>
    setPlace((previous) => ({
      ...destination,
      townId,
      visit: previous.visit + 1,
    }));
  const openSection = (tab: DashboardTabId) => navigate({ tab });

  const openResource = (resource: NotificationResource) => {
    const { entityType, townId } = resource;
    let targetTownId = activeTown?.id;
    if (townId && townId !== activeTown?.id) {
      const town = availableTowns.find(
        ({ id, code }) =>
          id === townId || code.toLowerCase() === townId.toLowerCase(),
      );
      if (town) {
        targetTownId = town.id;
        void setActiveTownId(town.id);
      }
    }
    if (entityType === 'INTAKE') {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.registrationLinks.all,
      });
    }
    navigate(destinationOf(resource), targetTownId);
  };

  // After a change of town, the section opens fresh: the member or activity
  // that was open belongs to the previous town. A visit made for the new town
  // (a notification or a search result) keeps what it should open.
  const activeTownId = activeTown?.id;
  const isVisitForThisTown =
    place.townId === undefined || place.townId === activeTownId;
  const shownTab = canOpenTab(user.role, place.tab) ? place.tab : 'dashboard';
  const shown: Destination = isVisitForThisTown
    ? { ...place, tab: shownTab }
    : { tab: shownTab };
  const pageKey = `${activeTownId ?? 'no-town'}:${place.visit}`;

  return (
    <div className="min-h-screen w-full bg-surface text-on-surface">
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={toggleSidebar}
        activeTab={shownTab}
        onSelectTab={openSection}
        onOpenHubSwitcher={() => setOpenWindow('towns')}
        hasMultiTownAccess={hasMultiTownAccess}
        onOpenSettings={() => setOpenWindow('settings')}
        isSettingsOpen={openWindow === 'settings'}
      />

      <Header
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebar={toggleSidebar}
        onOpenChangePassword={() => setOpenWindow('password')}
        onOpenSettings={() => setOpenWindow('settings')}
        onNavigateToResource={openResource}
        onNavigateToSection={openSection}
        title={
          shownTab === 'dashboard'
            ? t('dashboard:overview')
            : t(`navigation:${shownTab}`)
        }
        hasUpdate={Boolean(updateVersion)}
        onOpenWhatsNew={onOpenWhatsNew}
      />

      <main
        className={`pt-16 min-h-screen transition-all duration-200 pb-16 ${
          isSidebarCollapsed ? 'pl-[72px]' : 'pl-[260px]'
        }`}
      >
        <div className="max-w-[1536px] mx-auto w-full p-4 sm:p-6 lg:p-8">
          {updateVersion && (
            <UpdateAvailableBanner
              version={updateVersion}
              onOpen={onOpenWhatsNew}
            />
          )}
          <ExternalTownNotice homeTownId={user.homeTownId} />

          <motion.div
            key={pageKey}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{
              duration: 0.15,
              ease: 'easeOut',
            }}
            className="w-full"
          >
            <Suspense
              fallback={
                <div className="py-12 text-center text-sm text-outline">
                  {t('common:loadingPortal')}
                </div>
              }
            >
              {shown.tab === 'members' ? (
                <MembersFeature
                  initialSubTab={shown.memberSubTab}
                  initialMemberId={shown.memberId}
                  initialMemberTab={shown.memberTab}
                  initialIntakeSearch={shown.search}
                />
              ) : shown.tab === 'activities' ? (
                <ActivitiesFeature
                  initialActivityId={shown.activityId}
                  initialTab={shown.activityTab}
                />
              ) : shown.tab === 'reports' ? (
                <DriveExplorerFeature />
              ) : shown.tab === 'transfers' ? (
                <TransfersFeature initialSearch={shown.search} />
              ) : shown.tab === 'notifications' ? (
                <NotificationsFeature onNavigateToResource={openResource} />
              ) : (
                <DashboardOverview
                  user={user}
                  onSelectTab={openSection}
                  onOpenActivity={(entityId) =>
                    openResource({ entityType: 'ACTIVITY', entityId })
                  }
                  onOpenIntake={() => openResource({ entityType: 'INTAKE' })}
                />
              )}
            </Suspense>
          </motion.div>
        </div>
      </main>

      <StatusFooter isSidebarCollapsed={isSidebarCollapsed} />

      <BirthdayGreeting userId={user.id} />

      {openWindow === 'towns' && (
        <HubSwitcherModal
          onClose={closeWindow}
          onOpenMapView={onSwitchRegion}
        />
      )}
      {openWindow === 'settings' && (
        <SettingsModal
          onClose={closeWindow}
          onChangePassword={() => setOpenWindow('password')}
          onOpenUpdates={onOpenWhatsNew}
        />
      )}
      {openWindow === 'password' && (
        <ChangePasswordModal onClose={closeWindow} />
      )}
    </div>
  );
};
