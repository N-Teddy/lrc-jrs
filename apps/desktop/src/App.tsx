import { CoreProviders } from '@jrs/client-core';
import { AppRouter } from './router';
import { tauriStoreAdapter } from './storage/tauri-store.adapter';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

export default function App() {
  return (
    <CoreProviders
      storageAdapter={tauriStoreAdapter}
      baseUrl={API_BASE_URL}
      isDev={import.meta.env.DEV}
    >
      <AppRouter />
    </CoreProviders>
  );
}
