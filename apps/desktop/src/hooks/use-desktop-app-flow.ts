import {
  type AuthFlowScreenState,
  useAuth,
  useAuthFlowState,
  useHttp,
  useTownContext,
} from '@jrs/client-core';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { type AppLink, useAppLink } from './use-app-link';

export type { AuthFlowScreenState as AuthScreenState };

export function useDesktopAppFlow() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const http = useHttp();
  const { isLoadingTowns, accessibleTowns } = useTownContext();

  const flow = useAuthFlowState(isAuthenticated);

  // Security Cutoff Modal State
  const [isSessionTerminated, setIsSessionTerminated] = useState(false);
  const [deepLinkCode, setDeepLinkCode] = useState<string | null>(null);
  const { link, clearLink } = useAppLink();

  const { setCurrentScreen, setRecoveryIdentifier } = flow;
  const followLink = useCallback(
    (appLink: AppLink) => {
      if (appLink.identifier) setRecoveryIdentifier(appLink.identifier);
      if (appLink.screen === 'verify-otp') setDeepLinkCode(appLink.code);
      setCurrentScreen(appLink.screen);
      clearLink();
    },
    [setRecoveryIdentifier, setCurrentScreen, clearLink],
  );

  // Someone who is signed in confirms before leaving for a password reset.
  const isRecoveryLinkPending =
    !isLoading && isAuthenticated && link?.screen === 'verify-otp';

  // A link can start the app, so wait until the saved session is loaded.
  useEffect(() => {
    if (link && !isLoading && !isRecoveryLinkPending) followLink(link);
  }, [link, isLoading, isRecoveryLinkPending, followLink]);

  // Listen for session termination events from HTTP client (expired/revoked refresh token)
  useEffect(() => {
    const unsubscribe = http.onUnauthorizedEvent(() => {
      setIsSessionTerminated(true);
      flow.setCurrentScreen('login');
    });
    return unsubscribe;
  }, [http, flow.setCurrentScreen]);

  // Determine if user has view or edit access to multiple towns
  const hasMultiTownAccess = useMemo(() => {
    return accessibleTowns.length > 1;
  }, [accessibleTowns]);

  // Show the map/region selector whenever user explicitly clicked "Switch Region",
  // or on login before they have selected a town in their current session.
  const shouldShowRegionSelector = Boolean(
    isAuthenticated &&
      user &&
      hasMultiTownAccess &&
      (flow.isSwitchingRegion || !flow.hasExplicitlySelectedTown),
  );

  const handleForgotPasswordClick = (id: string) => {
    flow.setRecoveryIdentifier(id);
    flow.setCurrentScreen('forgot-password');
  };

  const handleCancelSetup = () => {
    flow.setSetupData(null);
    flow.setCurrentScreen('login');
  };

  const handleSetupComplete = () => {
    flow.setSetupData(null);
    flow.setCurrentScreen('login');
  };

  const handleBackToChangeContact = () => {
    setDeepLinkCode(null);
    flow.setCurrentScreen('forgot-password');
  };

  const handleBackToSignIn = () => {
    setDeepLinkCode(null);
    flow.handleBackToLogin();
  };

  const handleCodeVerified = (resetToken: string) => {
    setDeepLinkCode(null);
    flow.handleOtpVerified(resetToken);
  };

  const handleCodeSent = (
    identifier: string,
    channel: 'auto' | 'whatsapp' | 'email',
  ) => {
    setDeepLinkCode(null);
    flow.handleCodeSent(identifier, channel);
  };

  const handlePasswordResetComplete = () => {
    setDeepLinkCode(null);
    flow.handleRecoverySuccess();
  };

  const handleRecoveryLinkDecision = (accept: boolean) => {
    if (accept && link) followLink(link);
    else clearLink();
  };

  const handleAcknowledgeSessionTerminated = () => {
    setIsSessionTerminated(false);
    flow.setCurrentScreen('login');
  };

  return {
    user,
    isAuthenticated,
    isLoading: isLoading || (isAuthenticated && isLoadingTowns),
    hasMultiTownAccess,
    currentScreen: flow.currentScreen,
    setupData: flow.setupData,
    recoveryIdentifier: flow.recoveryIdentifier,
    recoveryChannel: flow.recoveryChannel,
    resetToken: flow.resetToken,
    deepLinkCode,
    isRecoveryLinkPending,
    isSessionTerminated,
    shouldShowRegionSelector,
    handleTownSelected: flow.handleTownSelected,
    handleSwitchRegion: flow.handleSwitchRegion,
    handleRequiresPasswordChange: flow.handleRequiresPasswordChange,
    handleCancelSetup,
    handleSetupComplete,
    handleForgotPasswordClick,
    handleBackToSignIn,
    handleCodeSent,
    handleBackToChangeContact,
    handleCodeVerified,
    handleRecoveryLinkDecision,
    handlePasswordResetComplete,
    handleAcknowledgeSessionTerminated,
  };
}
