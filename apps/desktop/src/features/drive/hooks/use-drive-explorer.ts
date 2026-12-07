import { useDriveExplorerActions } from './use-drive-explorer-actions';
import { useDriveExplorerData } from './use-drive-explorer-data';

export function useDriveExplorer() {
  const data = useDriveExplorerData();
  const actions = useDriveExplorerActions(data);
  return { ...data, ...actions };
}

export type DriveExplorerState = ReturnType<typeof useDriveExplorer>;
