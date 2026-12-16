import { useTranslation, useWebSocket } from '@jrs/client-core';
import { Bug } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { AppCrashFallback } from '../../../components';
import { Button } from '../../../components/Button';
import { desktopConfig } from '../../../config';
import { APP_VERSION } from '../../../constants/version';
import { SessionDuration } from './SessionDuration';

const CONNECTION = {
  connected: {
    label: 'dashboard:footer.liveUpdatesConnected',
    dot: 'bg-brand-secondary',
    text: 'text-on-surface',
    isPulsing: true,
  },
  connecting: {
    label: 'dashboard:footer.connecting',
    dot: 'bg-[#d97706]',
    text: 'text-[#8d6e19]',
    isPulsing: true,
  },
  disconnected: {
    label: 'dashboard:footer.offline',
    dot: 'bg-outline',
    text: 'text-outline',
    isPulsing: false,
  },
} as const;

/** The bar at the bottom: live connection, session length and version. */
export const StatusFooter: React.FC<{ isSidebarCollapsed: boolean }> = ({
  isSidebarCollapsed,
}) => {
  const { t } = useTranslation();
  const { status } = useWebSocket();
  const [isPreviewingCrash, setIsPreviewingCrash] = useState(false);
  const connection = CONNECTION[status];

  return (
    <>
      <footer
        className={`fixed bottom-0 right-0 h-11 z-20 border-t border-surface-container-highest bg-white/80 backdrop-blur-md px-6 sm:px-8 transition-all duration-200 select-none flex items-center ${
          isSidebarCollapsed ? 'left-[72px]' : 'left-[260px]'
        }`}
      >
        <div className="w-full max-w-[1536px] mx-auto flex items-center justify-between gap-4 text-xs text-outline">
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="relative flex h-2 w-2">
              {connection.isPulsing && (
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${connection.dot}`}
                />
              )}
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${connection.dot}`}
              />
            </span>
            <span className={`font-semibold ${connection.text}`}>
              {t(connection.label)}
            </span>
          </div>

          <div className="flex items-center gap-3 font-mono text-[11px] text-outline shrink-0">
            {desktopConfig.isDev && (
              <Button
                variant="custom"
                onClick={() => setIsPreviewingCrash(true)}
                className="px-2 py-0.5 rounded-sm bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-sans text-[10px] font-bold transition-colors cursor-pointer flex items-center gap-1 mr-1"
                title="Developer Only: Preview Crash & Error Screen"
              >
                <Bug size={12} weight="bold" />
                <span>DEV: Review Error Page</span>
              </Button>
            )}
            <SessionDuration />
            <span className="text-outline/60">•</span>
            <span className="px-2 py-0.5 rounded-sm bg-surface-container-low border border-surface-container-highest text-on-surface-variant font-bold">
              v{APP_VERSION}
            </span>
          </div>
        </div>
      </footer>
      {isPreviewingCrash && (
        <div className="fixed inset-0 z-50 bg-surface overflow-y-auto">
          <AppCrashFallback
            error={new Error('Test of the crash page')}
            errorInfo={null}
            onReset={() => setIsPreviewingCrash(false)}
          />
        </div>
      )}
    </>
  );
};
