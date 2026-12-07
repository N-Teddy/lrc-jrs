import { useTranslation } from '@jrs/client-core';
import {
  ArrowClockwise,
  CalendarBlank,
  Check,
  CheckCircle,
  DownloadSimple,
  Sparkle,
  Wrench,
  X,
} from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import type { useAppUpdater } from './use-app-updater';
import {
  getLocalChangelog,
  getReleaseNotes,
} from './utils/release-notes-parser';

type AppUpdaterHook = ReturnType<typeof useAppUpdater>;

interface UpdateModalProps {
  updater: AppUpdaterHook;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({ updater }) => {
  const { t, i18n } = useTranslation();
  const {
    isOpen,
    isChecking,
    isDownloading,
    isInstalled,
    downloadProgress,
    availableUpdate,
    currentVersion,
    hasUpdate,
    dismiss,
    startUpdate,
    checkForUpdates,
  } = updater;

  const changelogEntries = getLocalChangelog();
  const [selectedVersion, setSelectedVersion] = useState<string | null>(null);

  if (!isOpen) {
    return null;
  }

  // Active version being viewed
  const defaultVersion = availableUpdate
    ? availableUpdate.version
    : currentVersion;
  const activeVersion = selectedVersion || defaultVersion;
  const releaseNotes = getReleaseNotes(
    activeVersion,
    activeVersion === availableUpdate?.version ? availableUpdate?.body : null,
    i18n.language,
  );

  const isLinux =
    typeof navigator !== 'undefined' &&
    navigator.userAgent.toLowerCase().includes('linux');

  // Format date if present
  let formattedDate = '';
  if (releaseNotes.date) {
    try {
      const parsedDate = new Date(releaseNotes.date);
      if (!Number.isNaN(parsedDate.getTime())) {
        formattedDate = parsedDate.toLocaleDateString(
          i18n.language.startsWith('fr') ? 'fr-FR' : 'en-US',
          { year: 'numeric', month: 'long', day: 'numeric' },
        );
      } else {
        formattedDate = releaseNotes.date;
      }
    } catch {
      formattedDate = releaseNotes.date;
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-text-primary/40 backdrop-blur-xs p-4 sm:p-6 animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl overflow-hidden rounded-md bg-white shadow-2xl border border-surface-container-highest flex flex-col max-h-[88vh]">
        {/* Welcoming Warm Light Header (No Dark Colors) */}
        <div className="bg-gradient-to-r from-surface via-surface-container-low to-surface p-5 sm:p-6 border-b border-surface-container-highest shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-peach-container text-on-peach-container border border-peach-border-strong shadow-xs shrink-0">
                <Sparkle size={24} weight="fill" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-bold text-on-surface tracking-tight">
                    {releaseNotes.title ||
                      t(
                        'dashboard:whatsNewModal.title',
                        "What's New in LRC JRS",
                      )}
                  </h3>
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-white border border-surface-container-highest text-primary-container shadow-2xs">
                    v{activeVersion}
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {t(
                    'dashboard:whatsNewModal.subtitle',
                    'Helpful improvements and updates designed for your community teamwork.',
                  )}
                </p>
              </div>
            </div>

            {!isDownloading && !isInstalled && (
              <button
                type="button"
                onClick={dismiss}
                className="rounded-md p-1.5 text-outline hover:bg-[#ebdcd5] hover:text-on-surface transition-colors cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X size={18} weight="bold" />
              </button>
            )}
          </div>

          {/* Version Switcher Bar & Status Badge */}
          <div className="mt-4 pt-3 border-t border-[#ebdcd5]/70 flex flex-wrap items-center justify-between gap-3 text-xs">
            {/* Version Switcher Pills */}
            <div className="flex items-center gap-1.5 p-1 bg-surface-container-low rounded-md border border-surface-container-highest">
              <span className="text-[11px] font-bold text-outline px-1.5 uppercase tracking-wider">
                {t('dashboard:whatsNewModal.versions', 'Releases')}:
              </span>
              {changelogEntries.map((entry) => {
                const cleanEntry = entry.version.replace(/^v/, '');
                const cleanActive = activeVersion.replace(/^v/, '');
                const cleanCurrent = currentVersion.replace(/^v/, '');
                const isSelected = cleanActive === cleanEntry;
                const isCurrent = cleanCurrent === cleanEntry;

                return (
                  <button
                    key={entry.version}
                    type="button"
                    onClick={() => setSelectedVersion(entry.version)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-white text-primary-container shadow-2xs border border-surface-container-highest'
                        : 'text-on-surface-variant hover:text-on-surface hover:bg-white/60'
                    }`}
                  >
                    <span>v{entry.version}</span>
                    {isCurrent && (
                      <span className="text-[9px] px-1 py-0.2 rounded bg-brand-secondary-subtle text-brand-secondary font-bold">
                        {t('dashboard:whatsNewModal.current', 'Current')}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Date / Status Tag */}
            <div className="flex items-center gap-2">
              {formattedDate && (
                <div className="flex items-center gap-1.5 text-outline text-xs">
                  <CalendarBlank size={14} weight="bold" />
                  <span>{formattedDate}</span>
                </div>
              )}

              {hasUpdate ? (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#fff3e0] border border-[#ffe0b2] text-[#b76e00] font-semibold text-xs">
                  <span className="font-bold text-primary-container">
                    v{availableUpdate?.version} Update Available
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-brand-secondary-subtle border border-[#d2e0d5] text-success-text font-semibold text-xs">
                  <Check
                    size={14}
                    weight="bold"
                    className="text-brand-secondary"
                  />
                  <span>
                    {t(
                      'dashboard:whatsNewModal.upToDate',
                      'You are using the latest version',
                    )}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Content Body with 2-Column Responsive Layout */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 bg-white">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Column 1: New Features */}
            <div className="space-y-3 flex flex-col">
              <div className="flex items-center justify-between pb-1.5 border-b border-[#f0e6e1]">
                <div className="flex items-center gap-2 text-xs font-bold text-on-surface uppercase tracking-wider">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-peach-container text-on-peach-container">
                    <Sparkle size={12} weight="fill" />
                  </span>
                  <span>
                    {t(
                      'dashboard:whatsNewModal.featuresTitle',
                      'New Tools to Help Your Work',
                    )}
                  </span>
                </div>
                {releaseNotes.features.length > 0 && (
                  <span className="text-[11px] font-bold px-1.5 py-0.2 rounded-md bg-surface-container-low text-primary-container border border-surface-container-highest">
                    {releaseNotes.features.length}
                  </span>
                )}
              </div>

              {releaseNotes.features.length > 0 ? (
                <div className="space-y-2 flex-1">
                  {releaseNotes.features.map((feature, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg bg-surface-container-low/70 border border-surface-container-highest p-2.5 text-xs text-on-surface-variant leading-relaxed flex items-start gap-2.5 shadow-2xs hover:bg-surface-container-low transition-colors"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-primary-container mt-1.5 shrink-0" />
                      <span className="flex-1 font-medium">{feature}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg bg-surface-container-low/40 border border-dashed border-surface-container-highest p-4 text-center text-xs text-outline">
                  No new tools introduced in this release.
                </div>
              )}
            </div>

            {/* Column 2: Improvements & Fixes */}
            <div className="space-y-3 flex flex-col">
              <div className="flex items-center justify-between pb-1.5 border-b border-[#e2ece4]">
                <div className="flex items-center gap-2 text-xs font-bold text-on-surface uppercase tracking-wider">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#d8ebd9] text-success-text">
                    <Wrench size={12} weight="fill" />
                  </span>
                  <span>
                    {t(
                      'dashboard:whatsNewModal.fixesTitle',
                      'Improvements & Smoother Experience',
                    )}
                  </span>
                </div>
                {releaseNotes.fixes.length > 0 && (
                  <span className="text-[11px] font-bold px-1.5 py-0.2 rounded-md bg-brand-secondary-subtle text-brand-secondary border border-[#d2e0d5]">
                    {releaseNotes.fixes.length}
                  </span>
                )}
              </div>

              {releaseNotes.fixes.length > 0 ? (
                <div className="space-y-2 flex-1">
                  {releaseNotes.fixes.map((fix, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg bg-brand-secondary-subtle/60 border border-[#d2e0d5] p-2.5 text-xs text-success-text leading-relaxed flex items-start gap-2.5 shadow-2xs hover:bg-brand-secondary-subtle transition-colors"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-brand-secondary mt-1.5 shrink-0" />
                      <span className="flex-1 font-medium">{fix}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg bg-brand-secondary-subtle/30 border border-dashed border-[#d2e0d5] p-4 text-center text-xs text-outline">
                  No specific fixes recorded for this release.
                </div>
              )}
            </div>
          </div>

          {/* Download Progress Display */}
          {isDownloading && (
            <div className="space-y-2.5 pt-2 rounded-lg bg-surface border border-peach-container p-4">
              <div className="flex items-center justify-between text-xs font-medium text-on-surface">
                <span className="flex items-center gap-2">
                  <ArrowClockwise
                    className="animate-spin text-primary-container"
                    size={16}
                  />
                  {t(
                    'dashboard:whatsNewModal.downloading',
                    'Downloading update files...',
                  )}
                </span>
                <span className="font-mono font-bold text-primary-container">
                  {downloadProgress}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-md bg-surface-container-highest">
                <div
                  className="h-full bg-gradient-to-r from-primary-container to-[#d46a3d] transition-all duration-300 ease-out"
                  style={{ width: `${downloadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Installation Success */}
          {isInstalled && (
            <div className="rounded-lg bg-brand-secondary-subtle border border-[#d2e0d5] p-4 flex items-start gap-3">
              <CheckCircle
                size={22}
                weight="fill"
                className="text-brand-secondary shrink-0 mt-0.5"
              />
              <div className="text-xs text-success-text leading-relaxed">
                <strong className="font-bold block mb-0.5">
                  {t(
                    'dashboard:whatsNewModal.installed',
                    'Update installed! Please restart the portal to use the new version.',
                  )}
                </strong>
                {isLinux
                  ? 'Please close and restart the application from your menu.'
                  : 'The application will now apply the updates.'}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions (Light & Clean) */}
        <div className="flex items-center justify-between border-t border-surface-container-highest bg-[#faf8f6] px-5 sm:px-6 py-4 shrink-0">
          <div>
            {!hasUpdate && !isDownloading && !isInstalled && (
              <button
                type="button"
                onClick={() => checkForUpdates(true)}
                disabled={isChecking}
                className="flex items-center gap-2 text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors disabled:opacity-50 cursor-pointer px-3 py-1.5 rounded-md hover:bg-[#ebdcd5]"
              >
                <ArrowClockwise
                  size={15}
                  className={
                    isChecking ? 'animate-spin text-primary-container' : ''
                  }
                />
                <span>
                  {isChecking
                    ? t(
                        'dashboard:whatsNewModal.checking',
                        'Checking for updates...',
                      )
                    : t(
                        'dashboard:whatsNewModal.checkForUpdates',
                        'Check for updates',
                      )}
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {hasUpdate && !isDownloading && !isInstalled && (
              <>
                <button
                  type="button"
                  onClick={dismiss}
                  className="px-4 py-2 text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-[#ebdcd5] rounded-md transition-colors cursor-pointer"
                >
                  {t('dashboard:whatsNewModal.remindLater', 'Remind Me Later')}
                </button>
                <button
                  type="button"
                  onClick={startUpdate}
                  className="flex items-center gap-2 px-5 py-2 text-xs font-bold text-white bg-primary-container hover:bg-[#a0431f] active:bg-[#883818] rounded-md shadow-xs shadow-primary-container/30 transition-all cursor-pointer"
                >
                  <DownloadSimple size={16} weight="bold" />
                  <span>
                    {t(
                      'dashboard:whatsNewModal.updateNow',
                      'Install Update Now',
                    )}
                  </span>
                </button>
              </>
            )}

            {!hasUpdate && !isDownloading && !isInstalled && (
              <button
                type="button"
                onClick={dismiss}
                className="px-5 py-2 text-xs font-bold text-on-surface bg-white border border-surface-container-highest hover:bg-surface-container-low rounded-md shadow-2xs transition-all cursor-pointer"
              >
                {t('dashboard:whatsNewModal.close', 'Got It, Close')}
              </button>
            )}

            {isDownloading && (
              <span className="text-xs text-outline italic">
                Please keep the application open while updating...
              </span>
            )}

            {isInstalled && (
              <button
                type="button"
                onClick={dismiss}
                className="px-5 py-2 text-xs font-bold text-white bg-brand-secondary hover:bg-[#3d5a45] rounded-md shadow-xs transition-all cursor-pointer"
              >
                {t('dashboard:whatsNewModal.close', 'Got It, Close')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
