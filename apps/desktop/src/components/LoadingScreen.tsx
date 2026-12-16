import { useTranslation } from '@jrs/client-core';
import type React from 'react';
import appLogo from '../assets/app-logo.jpg';

export function LoadingScreen(): React.ReactElement {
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
          {t('common:loadingPortalMessage')}
        </p>
        <div className="mt-8 h-1 w-28 overflow-hidden rounded-full bg-[#f0e7e2]">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-primary-container" />
        </div>
      </div>
    </div>
  );
}
