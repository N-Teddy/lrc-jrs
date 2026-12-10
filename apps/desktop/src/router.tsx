import { useTranslation } from '@jrs/client-core';
import { MotionConfig } from 'motion/react';
import { useEffect } from 'react';
import { ErrorBoundary, ToastContainer, ZoomIndicator } from './components';
import { setSentryUser } from './core/sentry';
import {
  FirstTimeSetupScreen,
  ForgotPasswordScreen,
  LoginScreen,
  ResetPasswordScreen,
  SessionTerminatedModal,
  VerifyOtpScreen,
} from './features/auth';
import { DashboardLayout } from './features/dashboard';
import { useDesktopPreferences } from './features/settings/preferences';
import { useDesktopTheme } from './features/settings/theme';
import { RegionSelectorScreen } from './features/towns';
import { UpdateModal, useAppUpdater } from './features/updater';
import { useDesktopAppFlow } from './hooks/use-desktop-app-flow';
import { useZoomShortcuts } from './hooks/use-zoom-shortcuts';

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
    <div className="flex min-h-screen items-center justify-center bg-surface">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-container border-t-transparent" />
        <p className="text-xs font-medium text-on-surface-variant">
          {t('common:loadingPortal')}
        </p>
      </div>
    </div>
  );
}

export function AppRouter() {
  const preferences = useDesktopPreferences();
  useDesktopTheme(preferences.theme);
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
        role: flow.user.role,
        townCode: flow.user.homeTownId,
        email: flow.user.email,
      });
    } else {
      setSentryUser(null);
    }
  }, [flow.isAuthenticated, flow.user]);

  const resolveRoute = (): AppRoute => {
    // 1. Authenticated Flow
    if (flow.isAuthenticated && flow.user) {
      if (flow.shouldShowRegionSelector) return 'region-selector';
      return 'dashboard';
    }

    // 2. Setup Screen (Temporary Password login requires mandatory password change)
    if (flow.currentScreen === 'setup' && flow.setupData) return 'setup';

    // 3. Forgot Password Screen
    if (flow.currentScreen === 'forgot-password') return 'forgot-password';

    // 4. 6-Digit OTP Verification Screen
    if (flow.currentScreen === 'verify-otp') return 'verify-otp';

    // 5. Set New Password Screen
    if (flow.currentScreen === 'reset-password') return 'reset-password';

    // 6. Default: Universal Sign-In Screen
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
        <ErrorBoundary>{renderRoute()}</ErrorBoundary>
      </MotionConfig>

      <SessionTerminatedModal
        isOpen={flow.isSessionTerminated}
        onAcknowledge={flow.handleAcknowledgeSessionTerminated}
      />

      <UpdateModal updater={updater} />
      <ToastContainer />
      <ZoomIndicator zoom={zoom} visible={showIndicator} />
    </>
  );
}
