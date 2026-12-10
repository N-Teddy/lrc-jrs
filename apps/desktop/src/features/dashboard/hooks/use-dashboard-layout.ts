import { useCallback, useState } from 'react';
import { getDesktopPreferences } from '../../settings/preferences';

export type DashboardTabId =
  | 'dashboard'
  | 'members'
  | 'activities'
  | 'transfers'
  | 'access'
  | 'reports'
  | 'notifications';

const TAB_TITLES: Record<DashboardTabId, string> = {
  dashboard: 'Dashboard Overview',
  members: 'Members & Directory',
  activities: 'Activities & Calendar',
  transfers: 'Town Transfers',
  access: 'Access & Accounts',
  reports: 'Reports & Analytics',
  notifications: 'Notifications & Alerts',
};

export function useDashboardLayout() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<DashboardTabId>(
    () => getDesktopPreferences().startupPage,
  );
  const [isHubSwitcherOpen, setIsHubSwitcherOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const toggleSidebar = () => setIsSidebarCollapsed((prev) => !prev);
  const openHubSwitcher = () => setIsHubSwitcherOpen(true);
  const closeHubSwitcher = () => setIsHubSwitcherOpen(false);
  const openChangePassword = () => setIsChangePasswordOpen(true);
  const closeChangePassword = () => setIsChangePasswordOpen(false);
  const openSettings = useCallback(() => setIsSettingsOpen(true), []);
  const closeSettings = useCallback(() => setIsSettingsOpen(false), []);

  return {
    isSidebarCollapsed,
    toggleSidebar,
    activeTab,
    setActiveTab,
    isHubSwitcherOpen,
    openHubSwitcher,
    closeHubSwitcher,
    isChangePasswordOpen,
    openChangePassword,
    closeChangePassword,
    isSettingsOpen,
    openSettings,
    closeSettings,
    currentTabTitle: TAB_TITLES[activeTab],
  };
}
