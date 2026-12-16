import type { NotificationResource } from '@jrs/client-core';
import { useAuth, useTownContext, useTranslation } from '@jrs/client-core';
import {
  CaretDown,
  Gear,
  Key,
  SidebarSimple,
  SignOut,
  Sparkle,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import {
  LanguageToggle,
  NotificationBell,
  UserAvatar,
} from '../../../components';
import { Button } from '../../../components/Button';
import { SignOutDialog } from '../../../components/SignOutDialog';
import { desktopConfig } from '../../../config';
import { formatDate } from '../../../shared/dates';
import { formatCameroonPhone } from '../../../shared/formatting';
import type { DashboardTabId } from '../hooks/use-dashboard-layout';
import { HeaderGlobalSearch } from './HeaderGlobalSearch';

interface HeaderProps {
  isSidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenChangePassword: () => void;
  onOpenSettings: () => void;
  onNavigateToResource?: (resource: NotificationResource) => void;
  onOpenNotificationsPage?: () => void;
  title?: string;
  hasUpdate?: boolean;
  onOpenWhatsNew?: () => void;
  onNavigateToSection?: (tab: DashboardTabId) => void;
}

export const Header: React.FC<HeaderProps> = ({
  isSidebarCollapsed,
  onToggleSidebar,
  onOpenChangePassword,
  onOpenSettings,
  onNavigateToResource,
  onOpenNotificationsPage,
  title,
  hasUpdate = false,
  onOpenWhatsNew,
  onNavigateToSection,
}) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { activeTown } = useTownContext();
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Close profile dropdown when clicking outside or pressing Escape
  useEffect(() => {
    if (!isProfileMenuOpen) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setIsProfileMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsProfileMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isProfileMenuOpen]);

  const todayFormatted = formatDate(new Date(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <header
      className={`fixed top-0 right-0 h-16 bg-white/95 backdrop-blur-md border-b border-surface-container-highest z-20 flex items-center justify-between px-6 transition-all duration-200 gap-4 ${
        isSidebarCollapsed ? 'left-[72px]' : 'left-[260px]'
      }`}
    >
      {/* 1. Left: Breadcrumbs / Title */}
      <div className="flex items-center gap-3 shrink-0">
        {isSidebarCollapsed && (
          <Button
            variant="custom"
            type="button"
            onClick={onToggleSidebar}
            className="p-1.5 rounded-sm text-outline hover:bg-surface-container-low hover:text-on-surface transition cursor-pointer"
            title={t('navigation:expandSidebar')}
          >
            <SidebarSimple size={18} weight="bold" />
          </Button>
        )}

        <div className="flex flex-col">
          <div className="flex items-center gap-1.5 text-[11px] text-outline">
            <span>{t('common:portal')}</span>
            <span>›</span>
            <span className="font-semibold text-primary-container">
              {activeTown ? activeTown.name : t('common:country')}
            </span>
            <span>›</span>
            <span className="text-on-surface font-medium">{title}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <h1 className="text-base font-bold text-on-surface tracking-tight">
              {title}
            </h1>
            {desktopConfig.isDev && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300">
                DEV
              </span>
            )}
            <span className="text-[11px] text-outline hidden lg:inline">
              • {todayFormatted.toUpperCase()}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Middle: Large Centered Search Bar */}
      <div className="flex-1 flex justify-center max-w-xl mx-auto px-2">
        <HeaderGlobalSearch
          key={activeTown?.id ?? 'no-town'}
          onNavigateToResource={onNavigateToResource}
          onNavigateToSection={onNavigateToSection}
        />
      </div>

      {/* 3. Right: Notification Bell, Language Switcher & User Profile Button */}
      <div className="flex items-center gap-3 shrink-0">
        <NotificationBell
          onNavigateToResource={onNavigateToResource}
          onOpenNotificationsPage={onOpenNotificationsPage}
        />
        <LanguageToggle size="md" />

        <div ref={profileMenuRef} className="relative">
          <Button
            variant="custom"
            type="button"
            onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
            className="h-10 flex items-center gap-2.5 px-3 rounded-sm border border-surface-container-highest bg-white hover:bg-surface-container-low transition cursor-pointer relative"
          >
            <div className="relative">
              <UserAvatar
                avatarUrl={user?.avatarUrl}
                name={user?.fullName}
                size="sm"
              />
              {hasUpdate && (
                <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-container opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary-container ring-2 ring-white" />
                </span>
              )}
            </div>

            {/* User Name & Role always visible */}
            <div className="flex flex-col text-left leading-tight">
              <span className="text-xs font-bold text-on-surface">
                {user?.fullName || 'User'}
              </span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-block px-1.5 py-0.2 rounded bg-brand-secondary-subtle text-brand-secondary font-bold text-[10px]">
                  {user?.role}
                </span>
                <span className="text-[10px] text-outline font-medium">
                  {activeTown?.code || ''}
                </span>
              </div>
            </div>

            <CaretDown size={12} weight="bold" className="text-outline ml-1" />
          </Button>

          {/* Profile Dropdown Menu */}
          {isProfileMenuOpen && (
            <div className="absolute right-0 top-12 z-40 w-64 rounded-sm bg-white border border-surface-container-highest shadow-xl p-2 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center gap-3 px-2 py-2 border-b border-surface-container-highest mb-1">
                <UserAvatar
                  avatarUrl={user?.avatarUrl}
                  name={user?.fullName}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-on-surface truncate">
                    {user?.fullName}
                  </p>
                  <p className="text-[11px] text-outline truncate">
                    {user?.phoneNumber
                      ? formatCameroonPhone(user.phoneNumber)
                      : user?.email}
                  </p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="px-2 py-0.5 rounded bg-brand-secondary-subtle text-brand-secondary text-[10px] font-bold">
                      {t('dashboard:accessRole', { role: user?.role })}
                    </span>
                    {activeTown && (
                      <span className="text-[10px] text-outline truncate">
                        {t('dashboard:hubPrefix', { name: activeTown.name })}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <Button
                variant="custom"
                type="button"
                onClick={() => {
                  setIsProfileMenuOpen(false);
                  profileMenuRef.current?.querySelector('button')?.focus();
                  onOpenSettings();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs hover:bg-surface-container-low"
              >
                <Gear size={15} />
                <span>{t('common:settings.title')}</span>
              </Button>
              {/* What's New & Release Updates */}
              <Button
                variant="custom"
                type="button"
                onClick={() => {
                  setIsProfileMenuOpen(false);
                  onOpenWhatsNew?.();
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-sm text-xs font-medium text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Sparkle
                    size={15}
                    weight="bold"
                    className="text-primary-container"
                  />
                  <span>{t('dashboard:whatsNew')}</span>
                </div>
                {hasUpdate && (
                  <span className="px-1.5 py-0.5 rounded-full bg-primary-container text-white text-[10px] font-bold shadow-2xs animate-pulse">
                    {t('dashboard:updateBadge')}
                  </span>
                )}
              </Button>

              <Button
                variant="custom"
                type="button"
                onClick={() => {
                  setIsProfileMenuOpen(false);
                  onOpenChangePassword();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-sm text-xs font-medium text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface transition cursor-pointer"
              >
                <Key size={15} weight="bold" />
                <span>{t('dashboard:changePassword')}</span>
              </Button>

              <Button
                variant="custom"
                type="button"
                onClick={() => {
                  setIsProfileMenuOpen(false);
                  setIsSigningOut(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-sm text-xs font-bold text-error hover:bg-error-container transition cursor-pointer"
              >
                <SignOut size={15} weight="bold" />
                <span>{t('common:logOut')}</span>
              </Button>
            </div>
          )}
        </div>
      </div>
      {isSigningOut && <SignOutDialog onClose={() => setIsSigningOut(false)} />}
    </header>
  );
};
