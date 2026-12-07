import { CoreProviders } from '@jrs/client-core';
import { desktopConfig } from './config';
import { AppRouter } from './router';
import { tauriStoreAdapter } from './storage/tauri-store.adapter';

export default function App() {
  return (
    <CoreProviders
      storageAdapter={tauriStoreAdapter}
      baseUrl={desktopConfig.apiUrl}
      isDev={desktopConfig.isDev}
    >
      <AppRouter />
    </CoreProviders>
  );
}
