import type React from 'react';
import type { DashboardTabId } from '../hooks/use-dashboard-layout';

interface DashboardOverviewProps {
  user: unknown;
  onSelectTab: (tab: DashboardTabId) => void;
  onOpenCreateActivity?: () => void;
  onOpenRegisterMember?: () => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = () => {
  return <div className="w-full" />;
};
