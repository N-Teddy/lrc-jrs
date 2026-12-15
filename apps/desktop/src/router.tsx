import { useTranslation } from '@jrs/client-core';
import { MotionConfig } from 'motion/react';
import { lazy, Suspense, useEffect } from 'react';
import appLogo from './assets/app-logo.jpg';
import {
  AppModal,
  Button,
  ErrorBoundary,
  ToastContainer,
  ZoomIndicator,
} from './components';
import { setSentryUser } from './core/sentry';
import {
  FirstTimeSetupScreen,
  ForgotPasswordScreen,
  LoginScreen,
  ResetPasswordScreen,
  SessionTerminatedModal,
  VerifyOtpScreen,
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

/**
 * Application route identifiers. The desktop app uses state-driven navigation
 * (auth flow + town selection) rather than URL paths, so routes are resolved
 * from `useDesktopAppFlow` state in priority order.
 */
type AppRoute =
  | 'loading'
  | 'region-selector'
  | 'dashboard'
  | 'setup'
  | 'forgot-password'
  | 'verify-otp'
  | 'reset-password'
  | 'login';

function LoadingScreen() {
  const { t } = useTranslation();
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f8f5f2] px-6">
      <div className="pointer-events-none absolute -left-32 -top-36 h-96 w-96 rounded-full bg-[#f0d9ce]/50 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-44 -right-24 h-[28rem] w-[28rem] rounded-full bg-[#eadfd7]/60 blur-3xl" />
      <div
        className="relative flex w-full max-w-sm flex-col items-center rounded-2xl border border-[#eadfd7] bg-white/90 px-8 py-10 text-center shadow-[0_24px_70px_-32px_rgba(83,48,32,0.28)] backdrop-blur-sm"
        role="status"
        aria-live="polite"
      >
        <img
          src={appLogo}
          alt="LRC JRS"
          className="mb-7 h-16 w-16 rounded-xl object-cover shadow-sm"
        />
        <div className="relative mb-5 flex h-12 w-12 items-center justify-center">
          <div className="absolute inset-0 rounded-full border-[3px] border-[#f0e7e2]" />
          <div className="absolute inset-0 animate-spin rounded-full border-[3px] border-primary-container border-t-transparent" />
          <span className="h-2 w-2 rounded-full bg-primary-container" />
        </div>
        <p className="text-sm font-semibold tracking-wide text-on-surface">
          {t('common:loadingPortal')}
        </p>
        <p className="mt-2 text-xs text-outline">
          {t('common:loadingPortalMessage', 'Preparing your workspace…')}
        </p>
        <div className="mt-8 h-1 w-28 overflow-hidden rounded-full bg-[#f0e7e2]">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-primary-container" />
        </div>
      </div>
    </div>
  );
}

export function AppRouter() {
  const { t } = useTranslation();
  const preferences = useDesktopPreferences();
  useEffect(() => {
    document.documentElement.classList.toggle(
      'reduce-motion',
      preferences.reduceMotion,
    );
  }, [preferences.reduceMotion]);
  const flow = useDesktopAppFlow();
  const updater = useAppUpdater();
  const { zoom, showIndicator } = useZoomShortcuts();

  // Synchronize authenticated user context with Sentry telemetry
  useEffect(() => {
    if (flow.isAuthenticated && flow.user) {
      setSentryUser({
        id: flow.user.id,
      });
    } else {
      setSentryUser(null);
    }
  }, [flow.isAuthenticated, flow.user]);

  const resolveRoute = (): AppRoute => {
    // Recovery deep links must take precedence over an existing session.
    if (flow.currentScreen === 'forgot-password') return 'forgot-password';
    if (flow.currentScreen === 'verify-otp') return 'verify-otp';
    if (flow.currentScreen === 'reset-password') return 'reset-password';
    if (flow.currentScreen === 'setup' && flow.setupData) return 'setup';

    // 1. Authenticated Flow
    if (flow.isAuthenticated && flow.user) {
      if (flow.shouldShowRegionSelector) return 'region-selector';
      return 'dashboard';
    }

    // Default: Universal Sign-In Screen
    return 'login';
  };

  const renderRoute = () => {
    if (flow.isLoading) return <LoadingScreen />;

    switch (resolveRoute()) {
      case 'region-selector':
        if (!flow.user) return <LoadingScreen />;
        return (
          <RegionSelectorScreen
            user={flow.user}
            onTownSelected={flow.handleTownSelected}
          />
        );
      case 'dashboard':
        if (!flow.user) return <LoadingScreen />;
        return (
          <DashboardLayout
            user={flow.user}
            hasMultiTownAccess={flow.hasMultiTownAccess}
            onSwitchRegion={flow.handleSwitchRegion}
            hasUpdate={updater.hasUpdate}
            updateVersion={updater.availableUpdate?.version ?? null}
            onOpenWhatsNew={updater.openWhatsNew}
          />
        );
      case 'setup':
        if (!flow.setupData) return <LoadingScreen />;
        return (
          <FirstTimeSetupScreen
            setupToken={flow.setupData.setupToken}
            user={flow.setupData.user}
            onCancel={flow.handleCancelSetup}
            onSetupComplete={flow.handleSetupComplete}
          />
        );
      case 'forgot-password':
        return (
          <ForgotPasswordScreen
            initialIdentifier={flow.recoveryIdentifier}
            onBackToSignIn={flow.handleBackToSignIn}
            onCodeSent={flow.handleCodeSent}
          />
        );
      case 'verify-otp':
        return (
          <VerifyOtpScreen
            identifier={flow.recoveryIdentifier}
            channel={flow.recoveryChannel}
            initialCode={flow.deepLinkCode || undefined}
            onBackToChangeContact={flow.handleBackToChangeContact}
            onCodeVerified={flow.handleCodeVerified}
          />
        );
      case 'reset-password':
        return (
          <ResetPasswordScreen
            resetToken={flow.resetToken}
            identifier={flow.recoveryIdentifier}
            onBackToSignIn={flow.handleBackToSignIn}
            onPasswordResetComplete={flow.handlePasswordResetComplete}
          />
        );
      default:
        return (
          <LoginScreen
            initialIdentifier={flow.recoveryIdentifier}
            onRequiresPasswordChange={flow.handleRequiresPasswordChange}
            onForgotPasswordClick={flow.handleForgotPasswordClick}
          />
        );
    }
  };

  return (
    <>
      <MotionConfig
        reducedMotion={preferences.reduceMotion ? 'always' : 'user'}
      >
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className="flex min-h-screen items-center justify-center bg-surface text-sm text-outline">
                {t('common:loadingPortal', 'Loading portal...')}
              </div>
            }
          >
            {renderRoute()}
          </Suspense>
        </ErrorBoundary>
      </MotionConfig>

      <SessionTerminatedModal
        isOpen={flow.isSessionTerminated}
        onAcknowledge={flow.handleAcknowledgeSessionTerminated}
      />

      <AppModal
        isOpen={Boolean(flow.pendingRecoveryLink)}
        closeOnBackdrop={false}
        aria-label={t(
          'auth:recoveryLink.confirmTitle',
          'Password recovery link',
        )}
      >
        <div className="p-6">
          <h2 className="text-base font-bold text-on-surface">
            {t('auth:recoveryLink.confirmTitle', 'Password recovery link')}
          </h2>
          <p className="mt-2 text-sm text-on-surface-variant">
            {t(
              'auth:recoveryLink.confirmMessage',
              'A password recovery link was opened while you are signed in. Continue to the recovery screen?',
            )}
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => flow.handleRecoveryLinkDecision(false)}
            >
              {t('common:cancel', 'Cancel')}
            </Button>
            <Button onClick={() => flow.handleRecoveryLinkDecision(true)}>
              {t('auth:recoveryLink.continue', 'Continue')}
            </Button>
          </div>
        </div>
      </AppModal>

      <UpdateModal updater={updater} />
      <ToastContainer />
      <ZoomIndicator zoom={zoom} visible={showIndicator} />
    </>
  );
}
