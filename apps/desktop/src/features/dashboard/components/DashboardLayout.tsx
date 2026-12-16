import {
  queryKeys,
  useQueryClient,
  useTownContext,
  useTranslation,
  useWebSocket,
} from '@jrs/client-core';
import type { IAuthUser, NotificationResource } from '@jrs/shared';
import { ArrowUUpLeft, Bug, Buildings } from '@phosphor-icons/react';
import { motion } from 'motion/react';
import type React from 'react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { AppCrashFallback } from '../../../components';
import { Button } from '../../../components/Button';
import { desktopConfig } from '../../../config';
import {
  ActivityDetailTab,
  MemberDetailTab,
  MemberSubTab,
} from '../../../constants/enums';
import { APP_VERSION } from '../../../constants/version';
import { ChangePasswordModal } from '../../auth';
import { SettingsModal } from '../../settings/SettingsModal';
import { UpdateAvailableBanner } from '../../updater/UpdateAvailableBanner';
import { useDashboardLayout } from '../hooks/use-dashboard-layout';
import { DashboardOverview } from './DashboardOverview';
import { Header } from './Header';
import { HubSwitcherPopover } from './HubSwitcherPopover';
import { Sidebar } from './Sidebar';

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
  hasUpdate?: boolean;
  updateVersion?: string | null;
  onOpenWhatsNew?: () => void;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  user,
  onSwitchRegion,
  hasMultiTownAccess,
  hasUpdate,
  updateVersion,
  onOpenWhatsNew,
}) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const {
    activeTown,
    availableTowns,
    isViewingHomeTown,
    setActiveTownId,
    canWrite,
  } = useTownContext();

  const { status: socketStatus } = useWebSocket();

  const {
    isSidebarCollapsed,
    toggleSidebar,
    activeTab,
    setActiveTab,
    isHubSwitcherOpen,
    openHubSwitcher,
    closeHubSwitcher,
    isChangePasswordOpen,
    openChangePassword,
    closeChangePassword,
    isSettingsOpen,
    openSettings,
    closeSettings,
  } = useDashboardLayout();

  // Resource Navigation Deep-link States
  const [memberSubTab, setMemberSubTab] = useState<MemberSubTab>(
    MemberSubTab.Directory,
  );
  const [showDevErrorPreview, setShowDevErrorPreview] = useState(false);
  const [sessionDuration, setSessionDuration] = useState('0m');

  useEffect(() => {
    const loginTime = Date.now();
    const update = () => {
      const mins = Math.floor((Date.now() - loginTime) / 60000);
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      setSessionDuration(h > 0 ? `${h}h ${m}m` : `${m}m`);
    };
    update();
    const iv = setInterval(update, 30000);
    return () => clearInterval(iv);
  }, []);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [selectedMemberTab, setSelectedMemberTab] = useState<
    MemberDetailTab | undefined
  >(undefined);
  const [activityTab, setActivityTab] = useState<ActivityDetailTab | undefined>(
    undefined,
  );
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(
    null,
  );
  const [intakeSearch, setIntakeSearch] = useState('');
  const [transferSearch, setTransferSearch] = useState('');

  const tabTitle =
    activeTab === 'dashboard'
      ? t('dashboard:overview')
      : t(`navigation:${activeTab}`);

  const [navNonce, setNavNonce] = useState(0);

  const handleNavigateToSection = (tab: typeof activeTab) => {
    // Remounts the section, so clicking it again returns to its list.
    setNavNonce((n) => n + 1);
    if (tab === 'members') {
      setSelectedMemberId(null);
      setSelectedMemberTab(undefined);
      setMemberSubTab(MemberSubTab.Directory);
      setIntakeSearch('');
    } else if (tab === 'activities') {
      setSelectedActivityId(null);
      setActivityTab(undefined);
    } else if (tab === 'transfers') {
      setTransferSearch('');
    }
    setActiveTab(tab);
  };

  const handleNavigateToResource = (resource: NotificationResource) => {
    setNavNonce((n) => n + 1);
    // 1. Auto-switch town context if townId differs and user has access
    if (resource.townId && resource.townId !== activeTown?.id) {
      const townTarget = availableTowns.find(
        (t) =>
          t.id === resource.townId ||
          t.code?.toLowerCase() === resource.townId?.toLowerCase(),
      );
      if (townTarget) {
        void setActiveTownId(townTarget.id);
      }
    }

    // 2. Route to entity screen and specific sub-tabs
    switch (resource.entityType) {
      case 'ACTIVITY':
      case 'ATTENDANCE':
        setSelectedActivityId(resource.entityId || null);
        if (
          resource.subTab === 'attendance' ||
          resource.entityType === 'ATTENDANCE'
        ) {
          setActivityTab(ActivityDetailTab.Attendance);
        } else if (
          resource.subTab === 'audit-log' ||
          resource.subTab === 'history'
        ) {
          setActivityTab(ActivityDetailTab.History);
        } else if (resource.subTab === 'report') {
          setActivityTab(ActivityDetailTab.Report);
        } else {
          setActivityTab(ActivityDetailTab.Overview);
        }
        setActiveTab('activities');
        break;

      case 'MEMBER':
        setSelectedMemberId(resource.entityId || null);
        setSelectedMemberTab(
          resource.subTab === 'access'
            ? MemberDetailTab.Access
            : MemberDetailTab.Identity,
        );
        setMemberSubTab(MemberSubTab.Directory);
        setActiveTab('members');
        break;

      case 'INTAKE':
        setSelectedMemberId(null);
        setIntakeSearch(
          typeof resource.metadata?.searchTerm === 'string'
            ? resource.metadata.searchTerm
            : '',
        );
        setMemberSubTab(MemberSubTab.Reviews);
        setActiveTab('members');
        queryClient.invalidateQueries({
          queryKey: queryKeys.registrationLinks.all,
        });
        break;

      case 'TOWN_TRANSFER':
        setTransferSearch(
          typeof resource.metadata?.searchTerm === 'string'
            ? resource.metadata.searchTerm
            : '',
        );
        setActiveTab('transfers');
        break;

      case 'ACCESS':
        setMemberSubTab(MemberSubTab.Access);
        setActiveTab('access');
        break;

      case 'REPORT':
        if (resource.entityId) {
          setSelectedActivityId(resource.entityId);
          setActivityTab(ActivityDetailTab.Report);
          setActiveTab('activities');
        } else {
          setActiveTab('reports');
        }
        break;

      case 'DRIVE_FILE':
        setActiveTab('reports');
        break;

      default:
        setActiveTab('dashboard');
    }
  };

  return (
    <div className="min-h-screen w-full bg-surface text-on-surface">
      {/* 1. Left Sidebar */}
      <Sidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={toggleSidebar}
        activeTab={activeTab}
        onSelectTab={handleNavigateToSection}
        onOpenHubSwitcher={openHubSwitcher}
        hasMultiTownAccess={hasMultiTownAccess}
        onOpenSettings={openSettings}
        isSettingsOpen={isSettingsOpen}
      />

      {/* 2. Top Header */}
      <Header
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebar={toggleSidebar}
        onOpenChangePassword={openChangePassword}
        onOpenSettings={openSettings}
        onNavigateToResource={handleNavigateToResource}
        onOpenNotificationsPage={() => handleNavigateToSection('notifications')}
        title={tabTitle}
        hasUpdate={hasUpdate}
        onOpenWhatsNew={onOpenWhatsNew}
        onNavigateToSection={handleNavigateToSection}
      />

      {/* 3. Main Workspace Area */}
      <main
        className={`pt-16 min-h-screen transition-all duration-200 pb-16 ${
          isSidebarCollapsed ? 'pl-[72px]' : 'pl-[260px]'
        }`}
      >
        <div className="max-w-[1536px] mx-auto w-full p-4 sm:p-6 lg:p-8">
          <UpdateAvailableBanner
            version={updateVersion ?? null}
            onOpen={onOpenWhatsNew}
          />

          {/* External Town Ambient Notification */}
          {!isViewingHomeTown && activeTown && (
            <div className="mb-4 px-5 py-3 rounded-sm bg-warning-subtle border-2 border-warning-border shadow-xs flex flex-wrap items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2 duration-200 shrink-0">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-sm bg-[#ffecb3] border border-[#ffd54f] flex items-center justify-center text-[#b78103] shrink-0">
                  <Buildings size={22} weight="duotone" />
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black text-[#7a5500] uppercase tracking-wider">
                      {t('dashboard:externalHubTitle', {
                        name: activeTown.name,
                        code: activeTown.code,
                      })}
                    </span>
                    {!canWrite ? (
                      <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-warning-border text-[#6d4c00]">
                        {t('dashboard:readOnlyView')}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-secondary-container text-success-text">
                        {t('dashboard:writeAccessBadge')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#8d6e19] mt-0.5 font-medium">
                    {t('dashboard:externalHubDesc')}{' '}
                    {!canWrite && t('dashboard:noWriteAccessInTown')}
                  </p>
                </div>
              </div>

              {user.homeTownId && (
                <Button
                  variant="custom"
                  type="button"
                  onClick={() => setActiveTownId(user.homeTownId)}
                  className="px-4 py-2 rounded-sm bg-white hover:bg-[#fff9c4] text-[#7a5500] border border-[#ffd54f] text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowUUpLeft size={16} weight="bold" />
                  <span>{t('dashboard:returnToMyHub')}</span>
                </Button>
              )}
            </div>
          )}

          <motion.div
            key={activeTab}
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
                  {t('common:loadingPortal', 'Loading portal...')}
                </div>
              }
            >
              {activeTab === 'members' ? (
                <MembersFeature
                  key={`members-${selectedMemberId || 'all'}-${navNonce}`}
                  initialSubTab={memberSubTab}
                  initialMemberId={selectedMemberId}
                  initialMemberTab={selectedMemberTab}
                  initialIntakeSearch={intakeSearch}
                />
              ) : activeTab === 'activities' ? (
                <ActivitiesFeature
                  key={`activities-${selectedActivityId || 'all'}-${navNonce}`}
                  initialTab={activityTab}
                  initialActivityId={selectedActivityId}
                  onClearInitialActivityId={() => setSelectedActivityId(null)}
                />
              ) : activeTab === 'access' ? (
                <MembersFeature
                  key={`access-${navNonce}`}
                  initialSubTab={MemberSubTab.Access}
                  initialMemberId={selectedMemberId}
                />
              ) : activeTab === 'reports' ? (
                <DriveExplorerFeature />
              ) : activeTab === 'transfers' ? (
                <TransfersFeature
                  key={`transfers-${navNonce}`}
                  initialSearch={transferSearch}
                />
              ) : activeTab === 'notifications' ? (
                <NotificationsFeature
                  onNavigateToResource={handleNavigateToResource}
                />
              ) : (
                <DashboardOverview
                  user={user}
                  onSelectTab={handleNavigateToSection}
                  onOpenActivity={(activityId) =>
                    handleNavigateToResource({
                      entityType: 'ACTIVITY',
                      entityId: activityId,
                    })
                  }
                  onOpenIntake={() =>
                    handleNavigateToResource({ entityType: 'INTAKE' })
                  }
                />
              )}
            </Suspense>
          </motion.div>
        </div>
      </main>

      {/* 4. Global Stationary Operations Footer (Style 1 - Tech & System Status) */}
      <footer
        className={`fixed bottom-0 right-0 h-11 z-20 border-t border-surface-container-highest bg-white/80 backdrop-blur-md px-6 sm:px-8 transition-all duration-200 select-none flex items-center ${
          isSidebarCollapsed ? 'left-[72px]' : 'left-[260px]'
        }`}
      >
        <div className="w-full max-w-[1536px] mx-auto flex items-center justify-between gap-4 text-xs text-outline">
          {/* Left: Operational status with pulsing beacon connected to WebSocket */}
          <div className="flex items-center gap-2.5 shrink-0">
            {socketStatus === 'connected' ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-secondary opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-secondary" />
                </span>
                <span className="font-semibold text-on-surface">
                  {t(
                    'dashboard:footer.liveUpdatesConnected',
                    'Live updates connected',
                  )}
                </span>
              </>
            ) : socketStatus === 'connecting' ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#d97706] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#d97706]" />
                </span>
                <span className="font-semibold text-[#8d6e19]">
                  {t('dashboard:footer.connecting', 'Connecting Systems...')}
                </span>
              </>
            ) : (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-outline" />
                </span>
                <span className="font-semibold text-outline">
                  {t('dashboard:footer.offline', 'Systems Offline')}
                </span>
              </>
            )}
          </div>

          {/* Right: Build Metadata + Connected Session Duration */}
          <div className="flex items-center gap-3 font-mono text-[11px] text-outline shrink-0">
            {desktopConfig.isDev && (
              <Button
                variant="custom"
                type="button"
                onClick={() => setShowDevErrorPreview(true)}
                className="px-2 py-0.5 rounded-sm bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-sans text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1 mr-1"
                title="Developer Only: Preview Crash & Error Screen"
              >
                <Bug size={12} weight="bold" />
                <span>DEV: Review Error Page</span>
              </Button>
            )}
            <span className="font-sans font-medium text-on-surface-variant">
              {t('dashboard:footer.connectedDuration', {
                time: sessionDuration,
              })}
            </span>
            <span className="text-outline/60">•</span>
            <span className="px-2 py-0.5 rounded-sm bg-surface-container-low border border-surface-container-highest text-on-surface-variant font-bold">
              v{APP_VERSION}
            </span>
          </div>
        </div>
      </footer>

      {/* 4. Active Hub Switcher Popover */}
      <HubSwitcherPopover
        isOpen={isHubSwitcherOpen}
        onClose={closeHubSwitcher}
        onOpenMapView={onSwitchRegion}
        hasMultiTownAccess={hasMultiTownAccess}
        isSidebarCollapsed={isSidebarCollapsed}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={closeSettings}
        onChangePassword={openChangePassword}
        onOpenUpdates={onOpenWhatsNew}
      />

      {/* 5. In-App Change Password Modal */}
      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={closeChangePassword}
      />

      {/* 6. Dev-Only Error Page Preview Overlay */}
      {showDevErrorPreview && (
        <div className="fixed inset-0 z-50 bg-surface overflow-y-auto">
          <AppCrashFallback
            error={
              new Error(
                'DevSimulationError: Testing the application crash error page and diagnostics.',
              )
            }
            errorInfo={{
              componentStack:
                '    at DashboardLayout (DashboardLayout.tsx:372)\n    at AppContent (App.tsx:144)',
            }}
            onReset={() => setShowDevErrorPreview(false)}
          />
        </div>
      )}
    </div>
  );
};
