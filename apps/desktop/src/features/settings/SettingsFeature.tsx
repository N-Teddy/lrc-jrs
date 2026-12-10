import { toast, useAuth, useLanguage, useTranslation } from '@jrs/client-core';
import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { DEFAULT_ZOOM, getInitialZoom } from '../../hooks/use-zoom-shortcuts';
import { tauriStoreAdapter } from '../../storage/tauri-store.adapter';
import {
  type DesktopPreferences,
  defaultPreferences,
  startupPages,
  updateDesktopPreferences,
  useDesktopPreferences,
} from './preferences';

export function SettingsFeature({
  onChangePassword,
  onOpenUpdates,
}: {
  onChangePassword: () => void;
  onOpenUpdates?: () => void;
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { currentLanguage, setLanguage } = useLanguage(tauriStoreAdapter);
  const preferences = useDesktopPreferences();
  const [zoom, setZoom] = useState(getInitialZoom);
  useEffect(() => {
    const handler = (event: Event) => {
      const value: unknown = (event as CustomEvent<unknown>).detail;
      if (typeof value === 'number' && Number.isFinite(value)) setZoom(value);
    };
    window.addEventListener('jrs:zoom-changed', handler);
    return () => window.removeEventListener('jrs:zoom-changed', handler);
  }, []);
  const save = (patch: Partial<DesktopPreferences>) => {
    try {
      updateDesktopPreferences(patch);
    } catch {
      toast.error(t('common:settings.saveError'));
    }
  };
  const changeZoom = (value: number) => {
    setZoom(value);
    window.dispatchEvent(new CustomEvent('jrs:set-zoom', { detail: value }));
  };
  const selectClass =
    'rounded-sm border border-surface-container-highest bg-white px-3 py-2 text-sm text-on-surface';
  const toggle = (
    name:
      | 'desktopNotifications'
      | 'notificationPopups'
      | 'reduceMotion'
      | 'automaticUpdates',
  ) => (
    <label className="flex items-center justify-between gap-6 py-4 border-b border-surface-container-low">
      <span>{t(`common:settings.${name}`)}</span>
      <input
        type="checkbox"
        className="h-5 w-5 accent-primary-container"
        checked={preferences[name]}
        onChange={(event) => save({ [name]: event.target.checked })}
      />
    </label>
  );
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold">{t('common:settings.title')}</h2>
        <p className="text-sm text-outline mt-2">
          {t('common:settings.subtitle')}
        </p>
      </div>
      <section className="rounded-md border border-surface-container-highest bg-white p-6 space-y-4">
        <h3 className="font-bold">{t('common:settings.general')}</h3>
        <label className="flex items-center justify-between gap-6">
          <span>{t('common:settings.language')}</span>
          <select
            className={selectClass}
            value={currentLanguage.startsWith('fr') ? 'fr' : 'en'}
            onChange={(event) => {
              void setLanguage(event.target.value === 'fr' ? 'fr' : 'en').catch(
                () => toast.error(t('common:settings.saveError')),
              );
            }}
          >
            <option value="en">English</option>
            <option value="fr">Français</option>
          </select>
        </label>
        <label className="flex items-center justify-between gap-6">
          <span>{t('common:settings.startupPage')}</span>
          <select
            className={selectClass}
            value={preferences.startupPage}
            onChange={(event) =>
              save({
                startupPage:
                  startupPages.find((page) => page === event.target.value) ??
                  'dashboard',
              })
            }
          >
            {startupPages.map((page) => (
              <option key={page} value={page}>
                {t(`navigation:${page}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center justify-between gap-6">
          <span>{t('common:settings.zoom')}</span>
          <select
            className={selectClass}
            value={zoom}
            onChange={(event) => changeZoom(Number(event.target.value))}
          >
            {Array.from({ length: 11 }, (_, index) => (index + 5) / 10).map(
              (value) => (
                <option key={value} value={value}>
                  {Math.round(value * 100)}%
                </option>
              ),
            )}
          </select>
        </label>
        {toggle('reduceMotion')}
      </section>
      <section className="rounded-md border border-surface-container-highest bg-white p-6">
        <h3 className="font-bold">{t('common:settings.notifications')}</h3>
        {toggle('desktopNotifications')}
        {toggle('notificationPopups')}
        <p className="text-xs text-outline mt-3">
          {t('common:settings.notificationHint')}
        </p>
      </section>
      <section className="rounded-md border border-surface-container-highest bg-white p-6 space-y-4">
        <h3 className="font-bold">{t('common:settings.account')}</h3>
        <p className="text-sm">
          {user?.fullName} · {user?.email || user?.phoneNumber}
        </p>
        <Button variant="outline" onClick={onChangePassword}>
          {t('dashboard:changePassword')}
        </Button>
      </section>
      <section className="rounded-md border border-surface-container-highest bg-white p-6 space-y-4">
        <h3 className="font-bold">{t('common:settings.updates')}</h3>
        {toggle('automaticUpdates')}
        <Button variant="outline" onClick={onOpenUpdates}>
          {t('common:settings.openUpdates')}
        </Button>
      </section>
      <Button
        variant="outline"
        onClick={() => {
          save(defaultPreferences);
          changeZoom(DEFAULT_ZOOM);
        }}
      >
        {t('common:settings.reset')}
      </Button>
    </div>
  );
}
