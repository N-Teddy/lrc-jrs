import { useAuth, useHttp, useTownContext } from '@jrs/client-core';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AuthScreen } from '../features/auth';
import { type AppLink, useAppLink } from './use-app-link';

/** Decides between the sign-in screens, the town choice and the dashboard. */
export function useDesktopAppFlow() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { isLoadingTowns, accessibleTowns } = useTownContext();
  const http = useHttp();
  const { link, clearLink } = useAppLink();

  const [screen, setScreen] = useState<AuthScreen>({ name: 'login' });
  const [hasChosenTown, setHasChosenTown] = useState(false);
  const [isSessionTerminated, setIsSessionTerminated] = useState(false);
  // Read by the server's "unauthorized" signal, which outlives renders.
  const isSignedInRef = useRef(isAuthenticated);
  useEffect(() => {
    isSignedInRef.current = isAuthenticated;
  }, [isAuthenticated]);

  const followLink = useCallback(
    (target: AppLink) => {
      setScreen(target);
      clearLink();
    },
    [clearLink],
  );

  // Someone who is signed in confirms before leaving for a password reset.
  const linkToConfirm =
    !isLoading && isAuthenticated && link?.name === 'verify-otp' ? link : null;

  // A link can start the app, so wait until the saved session is loaded.
  useEffect(() => {
    if (link && !isLoading && !linkToConfirm) followLink(link);
  }, [link, isLoading, linkToConfirm, followLink]);

  // The server ended this session, e.g. because the password was changed.
  useEffect(
    () =>
      http.onUnauthorizedEvent(() => {
        // Already signed out, e.g. the socket ended the session and said so:
        // a late refused request must not show a second message.
        if (!isSignedInRef.current) return;
        setIsSessionTerminated(true);
        setScreen({ name: 'login' });
      }),
    [http],
  );

  useEffect(() => {
    if (!isAuthenticated) setHasChosenTown(false);
  }, [isAuthenticated]);

  const hasMultiTownAccess = accessibleTowns.length > 1;

  return {
    user: isAuthenticated ? user : null,
    isLoading: isLoading || (isAuthenticated && isLoadingTowns),
    screen,
    openScreen: setScreen,
    hasMultiTownAccess,
    isChoosingTown: hasMultiTownAccess && !hasChosenTown,
    onTownChosen: () => setHasChosenTown(true),
    onSwitchTown: () => setHasChosenTown(false),
    isSessionTerminated,
    onSessionEndSeen: () => setIsSessionTerminated(false),
    linkToConfirm,
    followLink,
    clearLink,
  };
}
