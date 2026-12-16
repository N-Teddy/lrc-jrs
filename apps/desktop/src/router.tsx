import { MotionConfig } from 'motion/react';
import { lazy, Suspense, useEffect } from 'react';
import { ErrorBoundary, ToastContainer, ZoomIndicator } from './components';
import { LoadingScreen } from './components/LoadingScreen';
import { setSentryUser } from './core/sentry';
import {
  AuthScreens,
  RecoveryLinkModal,
  SessionTerminatedModal,
} from './features/auth';
import { useDesktopPreferences } from './features/settings/preferences';
import { UpdateModal, useAppUpdater } from './features/updater';
import { useDesktopAppFlow } from './hooks/use-desktop-app-flow';
import { useZoomShortcuts } from './hooks/use-zoom-shortcuts';

const DashboardLayout = lazy(() =>
  import('./features/dashboard').then((module) => ({
    default: module.DashboardLayout,
  })),
);
const RegionSelectorScreen = lazy(() =>
  import('./features/towns').then((module) => ({
    default: module.RegionSelectorScreen,
  })),
);

/** The app has no web addresses: what it shows follows from the session. */
export function AppRouter() {
  const { reduceMotion } = useDesktopPreferences();
  const flow = useDesktopAppFlow();
  const updater = useAppUpdater();
  const { zoom, showIndicator } = useZoomShortcuts();
  const { user, linkToConfirm } = flow;
  const userId = user?.id;

  useEffect(() => {
    document.documentElement.classList.toggle(
      'reduce-motion',
      reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
  }, [reduceMotion]);

  useEffect(() => setSentryUser(userId), [userId]);

  const renderScreen = () => {
    if (flow.isLoading) return <LoadingScreen />;

    // A password reset goes before the session that may still be open.
    if (!user || flow.screen.name !== 'login') {
      return <AuthScreens screen={flow.screen} onOpen={flow.openScreen} />;
    }
    if (flow.isChoosingTown) {
      return (
        <RegionSelectorScreen user={user} onTownSelected={flow.onTownChosen} />
      );
    }
    return (
      <DashboardLayout
        user={user}
        hasMultiTownAccess={flow.hasMultiTownAccess}
        onSwitchRegion={flow.onSwitchTown}
        updateVersion={updater.availableUpdate?.version}
        onOpenWhatsNew={updater.open}
      />
    );
  };

  return (
    <>
      <MotionConfig reducedMotion={reduceMotion ? 'always' : 'user'}>
        <ErrorBoundary>
          <Suspense fallback={<LoadingScreen />}>{renderScreen()}</Suspense>
        </ErrorBoundary>
      </MotionConfig>

      {flow.isSessionTerminated && (
        <SessionTerminatedModal onAcknowledge={flow.onSessionEndSeen} />
      )}
      {linkToConfirm && (
        <RecoveryLinkModal
          onContinue={() => flow.followLink(linkToConfirm)}
          onCancel={flow.clearLink}
        />
      )}
      {updater.isOpen && <UpdateModal updater={updater} />}

      <ToastContainer />
      <ZoomIndicator zoom={zoom} visible={showIndicator} />
    </>
  );
}
