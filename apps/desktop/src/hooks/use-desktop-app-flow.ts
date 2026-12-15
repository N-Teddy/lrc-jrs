import {
  type AuthFlowScreenState,
  useAuth,
  useAuthFlowState,
  useHttp,
  useTownContext,
} from '@jrs/client-core';
import { useEffect, useMemo, useState } from 'react';

export type { AuthFlowScreenState as AuthScreenState };

export function useDesktopAppFlow() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const http = useHttp();
  const { isLoadingTowns, accessibleTowns } = useTownContext();

  const flow = useAuthFlowState(isAuthenticated);

  // Security Cutoff Modal State
  const [isSessionTerminated, setIsSessionTerminated] = useState(false);
  const [deepLinkCode, setDeepLinkCode] = useState<string | null>(null);
  const [pendingRecoveryLink, setPendingRecoveryLink] = useState<{
    identifier: string;
    code: string | null;
  } | null>(null);

  // Deep linking listener (e.g. lrc-jrs://reset-password?code=123456 or lrc-jrs://login)
  useEffect(() => {
    let unlisten: (() => void) | undefined;

    const processDeepLink = (rawUrl: string) => {
      try {
        const normalized = rawUrl
          .replace(/^lrc-jrs:\/\//i, 'http://desktop.local/')
          .replace(/^lrc:\/\//i, 'http://desktop.local/');
        const parsed = new URL(normalized);
        const action = (
          parsed.pathname.replace(/^\//, '') ||
          parsed.hostname ||
          ''
        ).toLowerCase();
        const code = parsed.searchParams.get('code');
        const identifier =
          parsed.searchParams.get('identifier') ||
          parsed.searchParams.get('email');

        if (action === 'reset-password' || action === 'verify-otp') {
          if (!identifier) return;
          const recoveryLink = { identifier, code };
          if (isAuthenticated) {
            setPendingRecoveryLink(recoveryLink);
          } else {
            flow.setRecoveryIdentifier(identifier);
            setDeepLinkCode(code);
            flow.setCurrentScreen('verify-otp');
          }
        } else if (action === 'login' || action === 'setup') {
          if (identifier) {
            flow.setRecoveryIdentifier(identifier);
          }
          flow.setCurrentScreen('login');
        }
      } catch {
        console.warn('Failed to parse deep link URL.');
      }
    };

    // Cold start & Runtime URL listeners via Tauri plugin
    import('@tauri-apps/plugin-deep-link')
      .then(({ getCurrent, onOpenUrl }) => {
        getCurrent()
          .then((urls) => {
            if (urls && urls.length > 0) {
              processDeepLink(urls[0]);
            }
          })
          .catch(() => {});

        onOpenUrl((urls) => {
          if (urls && urls.length > 0) {
            processDeepLink(urls[0]);
          }
        })
          .then((fn) => {
            unlisten = fn;
          })
          .catch(() => {});
      })
      .catch(() => {});

    return () => {
      if (unlisten) unlisten();
    };
  }, [flow.setCurrentScreen, flow.setRecoveryIdentifier, isAuthenticated]);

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
    const recoveryLink = pendingRecoveryLink;
    setPendingRecoveryLink(null);
    if (!accept || !recoveryLink) return;
    flow.setRecoveryIdentifier(recoveryLink.identifier);
    setDeepLinkCode(recoveryLink.code);
    flow.setCurrentScreen('verify-otp');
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
    pendingRecoveryLink,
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
