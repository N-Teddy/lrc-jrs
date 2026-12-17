import { useTranslation } from '@jrs/client-core';
import {
  ArrowClockwise,
  CalendarBlank,
  Check,
  CheckCircle,
  DownloadSimple,
  type Icon,
  Sparkle,
  Wrench,
} from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { AppModal } from '../../components/AppModal';
import { Button } from '../../components/Button';
import { ModalHeader } from '../../components/ModalHeader';
import { APP_VERSION } from '../../constants/version';
import { formatLongDate } from '../../shared/dates';
import { getReleaseNotes, releaseVersions } from './release-notes';
import type { AppUpdater } from './use-app-updater';

const NOTE_TONES = {
  primary: {
    icon: 'bg-peach-container text-on-peach-container',
    count:
      'bg-surface-container-low text-primary-container border-surface-container-highest',
    item: 'bg-surface-container-low/70 border-surface-container-highest text-on-surface-variant',
    dot: 'bg-primary-container',
  },
  success: {
    icon: 'bg-brand-secondary-subtle text-success-text',
    count:
      'bg-brand-secondary-subtle text-brand-secondary border-brand-secondary/20',
    item: 'bg-brand-secondary-subtle/60 border-brand-secondary/20 text-success-text',
    dot: 'bg-brand-secondary',
  },
};

function ReleaseNoteList({
  icon: ListIcon,
  title,
  notes,
  emptyText,
  tone,
}: {
  icon: Icon;
  title: string;
  notes: string[];
  emptyText: string;
  tone: keyof typeof NOTE_TONES;
}): React.ReactElement {
  const styles = NOTE_TONES[tone];
  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2 border-b border-surface-container pb-1.5 text-xs font-bold uppercase tracking-wider text-on-surface">
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-md ${styles.icon}`}
        >
          <ListIcon size={12} weight="fill" />
        </span>
        <span className="flex-1">{title}</span>
        {notes.length > 0 && (
          <span
            className={`rounded-md border px-1.5 text-[11px] ${styles.count}`}
          >
            {notes.length}
          </span>
        )}
      </h3>

      {notes.length > 0 ? (
        <ul className="space-y-2">
          {notes.map((note) => (
            <li
              key={note}
              className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs font-medium leading-relaxed ${styles.item}`}
            >
              <span
                className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${styles.dot}`}
              />
              <span>{note}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed border-surface-container-highest p-4 text-center text-xs text-outline">
          {emptyText}
        </p>
      )}
    </section>
  );
}

interface UpdateModalProps {
  updater: AppUpdater;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({ updater }) => {
  const { t, i18n } = useTranslation();
  const {
    phase,
    availableUpdate,
    downloadProgress,
    errorKey,
    checkForUpdates,
    startUpdate,
    close,
  } = updater;
  const newVersion = availableUpdate?.version;

  const [version, setVersion] = useState(newVersion ?? APP_VERSION);
  const notes = getReleaseNotes(version, i18n.language === 'en' ? 'en' : 'fr');
  const versions =
    newVersion && !releaseVersions.includes(newVersion)
      ? [newVersion, ...releaseVersions]
      : releaseVersions;

  const isChecking = phase === 'checking';
  const isDownloading = phase === 'downloading';
  const isInstalled = phase === 'installed';

  return (
    <AppModal
      isOpen
      aria-labelledby="update-modal-title"
      panelClassName="relative w-full max-w-3xl my-auto bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden max-h-[88vh]"
    >
      <ModalHeader
        icon={Sparkle}
        titleId="update-modal-title"
        title={notes?.title ?? t('dashboard:whatsNewModal.title')}
        subtitle={t('dashboard:whatsNewModal.subtitle')}
        onClose={isDownloading ? undefined : close}
      />

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-surface-container bg-surface px-6 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="px-1.5 text-[11px] font-bold uppercase tracking-wider text-outline">
            {t('dashboard:whatsNewModal.versions')}
          </span>
          {versions.map((entry) => (
            <Button
              variant="custom"
              key={entry}
              aria-pressed={entry === version}
              onClick={() => setVersion(entry)}
              className={`flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1 font-semibold transition-colors ${
                entry === version
                  ? 'border-surface-container-highest bg-white text-primary-container shadow-2xs'
                  : 'border-transparent text-on-surface-variant hover:bg-white hover:text-on-surface'
              }`}
            >
              v{entry}
              {entry === APP_VERSION && (
                <span className="rounded bg-brand-secondary-subtle px-1 text-[9px] font-bold text-brand-secondary">
                  {t('dashboard:whatsNewModal.current')}
                </span>
              )}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {notes && (
            <span className="flex items-center gap-1.5 text-outline">
              <CalendarBlank size={14} weight="bold" />
              {formatLongDate(notes.date)}
            </span>
          )}
          {newVersion && !isInstalled && (
            <span className="rounded-md border border-peach-border bg-on-primary-container px-2.5 py-1 font-bold text-primary-container">
              {t('dashboard:whatsNewModal.updateAvailableVersion', {
                version: newVersion,
              })}
            </span>
          )}
          {phase === 'upToDate' && (
            <span className="flex items-center gap-1.5 rounded-md border border-brand-secondary/20 bg-brand-secondary-subtle px-2.5 py-1 font-semibold text-success-text">
              <Check size={14} weight="bold" className="text-brand-secondary" />
              {t('dashboard:whatsNewModal.upToDate')}
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        {notes ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <ReleaseNoteList
              icon={Sparkle}
              title={t('dashboard:whatsNewModal.featuresTitle')}
              notes={notes.features}
              emptyText={t('dashboard:whatsNewModal.noNewTools')}
              tone="primary"
            />
            <ReleaseNoteList
              icon={Wrench}
              title={t('dashboard:whatsNewModal.fixesTitle')}
              notes={notes.fixes}
              emptyText={t('dashboard:whatsNewModal.noFixes')}
              tone="success"
            />
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-surface-container-highest p-6 text-center text-sm text-on-surface-variant">
            {t('dashboard:whatsNewModal.notesAfterInstall')}
          </p>
        )}

        {isDownloading && (
          <div className="space-y-2.5 rounded-lg border border-peach-container bg-surface p-4">
            <div className="flex items-center justify-between text-xs font-medium text-on-surface">
              <span className="flex items-center gap-2">
                <ArrowClockwise
                  className="animate-spin text-primary-container"
                  size={16}
                />
                {t('dashboard:whatsNewModal.downloading')}
              </span>
              <span className="font-mono font-bold text-primary-container">
                {downloadProgress}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-md bg-surface-container-highest">
              <div
                className="h-full bg-primary-container transition-all duration-300 ease-out"
                style={{ width: `${downloadProgress}%` }}
              />
            </div>
          </div>
        )}

        {isInstalled && (
          <div className="flex items-start gap-3 rounded-lg border border-brand-secondary/20 bg-brand-secondary-subtle p-4">
            <CheckCircle
              size={22}
              weight="fill"
              className="mt-0.5 shrink-0 text-brand-secondary"
            />
            <div className="text-xs leading-relaxed text-success-text">
              <strong className="mb-0.5 block font-bold">
                {t('dashboard:whatsNewModal.installed')}
              </strong>
              {navigator.userAgent.includes('Linux')
                ? t('dashboard:whatsNewModal.restartLinux')
                : t('dashboard:whatsNewModal.restarting')}
            </div>
          </div>
        )}

        {errorKey && (
          <p
            role="alert"
            className="rounded-md border border-error bg-error-container p-3 text-sm text-on-error-container"
          >
            {t(errorKey)}
          </p>
        )}
      </div>

      {!isDownloading && (
        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-surface-container bg-surface px-6 py-4">
          {isInstalled ? (
            <Button onClick={close}>
              {t('dashboard:whatsNewModal.close')}
            </Button>
          ) : newVersion ? (
            <>
              <Button variant="outline" onClick={close}>
                {t('dashboard:whatsNewModal.remindLater')}
              </Button>
              <Button onClick={startUpdate} disabled={isChecking}>
                <DownloadSimple size={16} weight="bold" />
                {t('dashboard:whatsNewModal.updateNow')}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                className="mr-auto"
                onClick={() => checkForUpdates(true)}
                loading={isChecking}
              >
                {!isChecking && <ArrowClockwise size={15} />}
                {isChecking
                  ? t('dashboard:whatsNewModal.checking')
                  : t('dashboard:whatsNewModal.checkForUpdates')}
              </Button>
              <Button variant="outline" onClick={close}>
                {t('dashboard:whatsNewModal.close')}
              </Button>
            </>
          )}
        </div>
      )}
    </AppModal>
  );
};
