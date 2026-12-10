import { toast, useAuth, useLanguage, useTranslation } from '@jrs/client-core';
import {
  ArrowClockwise,
  Bell,
  CheckCircle,
  Gear,
  Globe,
  Key,
  Monitor,
  Moon,
  Palette,
  ShieldCheck,
  Sun,
} from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { CustomSelect } from '../../components/CustomSelect';
import { UserAvatar } from '../../components/UserAvatar';
import { DEFAULT_ZOOM, getInitialZoom } from '../../hooks/use-zoom-shortcuts';
import { tauriStoreAdapter } from '../../storage/tauri-store.adapter';
import {
  type DesktopPreferences,
  defaultPreferences,
  startupPages,
  updateDesktopPreferences,
  useDesktopPreferences,
} from './preferences';

const sections = [
  { id: 'general', icon: Gear },
  { id: 'appearance', icon: Palette },
  { id: 'notifications', icon: Bell },
  { id: 'account', icon: ShieldCheck },
  { id: 'updates', icon: ArrowClockwise },
] as const;
type Section = (typeof sections)[number]['id'];

function SettingRow({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b border-surface-container-highest/60 py-5 last:border-0">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-on-surface">{title}</p>
        {description && (
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-on-surface-variant">
            {description}
          </p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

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
  const [section, setSection] = useState<Section>('general');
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
  const toggle = (
    name:
      | 'desktopNotifications'
      | 'notificationPopups'
      | 'reduceMotion'
      | 'automaticUpdates',
  ) => (
    <SettingRow
      title={t(`common:settings.${name}`)}
      description={t(`common:settings.${name}Hint`)}
    >
      <button
        type="button"
        role="switch"
        aria-checked={preferences[name]}
        aria-label={t(`common:settings.${name}`)}
        onClick={() => save({ [name]: !preferences[name] })}
        className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-container ${preferences[name] ? 'border-brand-primary bg-brand-primary' : 'border-outline-variant bg-surface-container-highest'}`}
      >
        <span
          className={`h-4 w-4 rounded-full shadow-sm transition-transform ${preferences[name] ? 'translate-x-5' : 'translate-x-0'}`}
          style={{ backgroundColor: '#ffffff' }}
        />
      </button>
    </SettingRow>
  );
  const activeSection =
    sections.find((item) => item.id === section) ?? sections[0];
  const Icon = activeSection.icon;
  return (
    <div className="flex h-[calc(100dvh-192px)] min-h-[360px] max-w-6xl flex-col gap-5">
      <div className="flex shrink-0 items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            {t('common:settings.title')}
          </h2>
          <p className="mt-1 text-xs text-on-surface-variant">
            {t('common:settings.subtitle')}
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-success-border/40 bg-brand-secondary-subtle px-3 py-1.5 text-[11px] font-semibold text-success-text">
          <CheckCircle size={14} weight="fill" />
          {t('common:settings.autoSave')}
        </span>
      </div>
      <div className="flex min-h-0 flex-1 overflow-hidden rounded-xl border border-surface-container-highest bg-surface-container-lowest shadow-sm">
        <nav
          aria-label={t('common:settings.sections')}
          className="flex w-48 shrink-0 flex-col border-r border-surface-container-highest bg-surface-container-low/50 p-3 lg:w-56"
        >
          <span className="px-3 pb-3 pt-2 text-[10px] font-bold uppercase tracking-widest text-outline">
            {t('common:settings.preferences')}
          </span>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
            {sections.map((item) => {
              const ItemIcon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={section === item.id ? 'page' : undefined}
                  aria-controls="settings-panel"
                  onClick={() => setSection(item.id)}
                  className={`flex w-full items-center gap-3 rounded-md px-3 py-3 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary-container ${section === item.id ? 'bg-on-primary-container text-primary-container' : 'text-on-surface-variant hover:bg-surface-container'}`}
                >
                  <ItemIcon
                    size={18}
                    weight={section === item.id ? 'fill' : 'regular'}
                  />
                  {t(`common:settings.${item.id}`)}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-surface-container-highest px-3 pt-4 text-[10px] leading-relaxed text-outline">
            <Monitor size={16} className="shrink-0" />
            {t('common:settings.deviceOnly')}
          </div>
        </nav>
        <section
          id="settings-panel"
          aria-labelledby="settings-panel-title"
          className="min-w-0 flex-1 overflow-y-auto p-6 lg:px-8"
        >
          <div className="mb-3 flex items-start gap-3 border-b border-surface-container-highest pb-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-on-primary-container text-primary-container">
              <Icon size={21} weight="duotone" />
            </span>
            <div>
              <h3 id="settings-panel-title" className="text-lg font-bold">
                {t(`common:settings.${section}`)}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                {t(`common:settings.${section}Description`)}
              </p>
            </div>
          </div>
          {section === 'general' && (
            <>
              <SettingRow
                title={t('common:settings.language')}
                description={t('common:settings.languageHint')}
              >
                <CustomSelect
                  className="w-48"
                  ariaLabel={t('common:settings.language')}
                  value={currentLanguage.startsWith('fr') ? 'fr' : 'en'}
                  options={[
                    { value: 'en', label: 'English', icon: Globe },
                    { value: 'fr', label: 'Français', icon: Globe },
                  ]}
                  onChange={(value) => {
                    void setLanguage(value === 'fr' ? 'fr' : 'en').catch(() =>
                      toast.error(t('common:settings.saveError')),
                    );
                  }}
                />
              </SettingRow>
              <SettingRow
                title={t('common:settings.startupPage')}
                description={t('common:settings.startupPageHint')}
              >
                <CustomSelect
                  className="w-48"
                  ariaLabel={t('common:settings.startupPage')}
                  value={preferences.startupPage}
                  onChange={(value) => save({ startupPage: value })}
                  options={startupPages.map((page) => ({
                    value: page,
                    label: t(`navigation:${page}`),
                  }))}
                />
              </SettingRow>
              <SettingRow
                title={t('common:settings.reset')}
                description={t('common:settings.resetHint')}
              >
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    save(defaultPreferences);
                    changeZoom(DEFAULT_ZOOM);
                  }}
                >
                  <ArrowClockwise size={14} />
                  {t('common:settings.restore')}
                </Button>
              </SettingRow>
            </>
          )}
          {section === 'appearance' && (
            <>
              <SettingRow
                title={t('common:settings.theme')}
                description={t('common:settings.themeHint')}
              >
                <CustomSelect
                  className="w-48"
                  ariaLabel={t('common:settings.theme')}
                  value={preferences.theme}
                  onChange={(value) => save({ theme: value })}
                  options={[
                    {
                      value: 'system',
                      label: t('common:settings.system'),
                      icon: Monitor,
                    },
                    {
                      value: 'light',
                      label: t('common:settings.light'),
                      icon: Sun,
                    },
                    {
                      value: 'dark',
                      label: t('common:settings.dark'),
                      icon: Moon,
                    },
                  ]}
                />
              </SettingRow>
              <div
                aria-hidden="true"
                className="settings-theme-preview my-3 grid grid-cols-2 gap-3 rounded-lg bg-surface-container-low p-3"
              >
                {(['light', 'dark'] as const).map((mode) => (
                  <div
                    key={mode}
                    className={`theme-preview-${mode} rounded-md border p-3`}
                  >
                    <div className="preview-accent mb-2 h-1.5 w-12 rounded-full" />
                    <div className="flex gap-2">
                      <div className="preview-track h-12 w-8 rounded" />
                      <div className="preview-card flex-1 rounded border p-2">
                        <div className="preview-track h-1 w-3/4 rounded" />
                        <div className="preview-track mt-2 h-1 w-1/2 rounded" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <SettingRow
                title={t('common:settings.zoom')}
                description={t('common:settings.zoomHint')}
              >
                <CustomSelect
                  className="w-48"
                  ariaLabel={t('common:settings.zoom')}
                  value={String(zoom)}
                  onChange={(value) => changeZoom(Number(value))}
                  options={Array.from({ length: 11 }, (_, index) => ({
                    value: String((index + 5) / 10),
                    label: `${(index + 5) * 10}%`,
                  }))}
                />
              </SettingRow>
              {toggle('reduceMotion')}
            </>
          )}
          {section === 'notifications' && (
            <>
              {toggle('desktopNotifications')}
              {toggle('notificationPopups')}
              <p className="mt-5 rounded-lg border border-surface-container-highest bg-surface-container-low p-4 text-xs leading-relaxed text-on-surface-variant">
                {t('common:settings.notificationHint')}
              </p>
            </>
          )}
          {section === 'account' && (
            <>
              <div className="my-5 flex items-center gap-4 rounded-lg border border-surface-container-highest bg-surface-container-low p-4">
                <UserAvatar
                  name={user?.fullName}
                  avatarUrl={user?.avatarUrl}
                  size="lg"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{user?.fullName}</p>
                  <p className="mt-1 truncate text-xs text-on-surface-variant">
                    {user?.email || user?.phoneNumber}
                  </p>
                </div>
                {user?.role && (
                  <span className="ml-auto rounded bg-brand-secondary-subtle px-2 py-1 text-[10px] font-bold text-success-text">
                    {user.role}
                  </span>
                )}
              </div>
              <SettingRow
                title={t('dashboard:changePassword')}
                description={t('common:settings.passwordHint')}
              >
                <Button variant="outline" size="sm" onClick={onChangePassword}>
                  <Key size={14} />
                  {t('dashboard:changePassword')}
                </Button>
              </SettingRow>
            </>
          )}
          {section === 'updates' && (
            <>
              {toggle('automaticUpdates')}
              <SettingRow
                title={t('common:settings.openUpdates')}
                description={t('common:settings.updateHint')}
              >
                <Button variant="outline" size="sm" onClick={onOpenUpdates}>
                  <ArrowClockwise size={14} />
                  {t('common:settings.viewUpdates')}
                </Button>
              </SettingRow>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
