import { type IStorageAdapter, i18n, toast } from '@jrs/client-core';
import { LazyStore } from '@tauri-apps/plugin-store';

function reportStorageError(): void {
  toast.error(
    i18n.t(
      'common:errors.storageUnavailable',
      'A storage location failed. Some data may not be available after restarting the app.',
    ),
  );
}

function hasWindowStorage(): boolean {
  return typeof window !== 'undefined' && Boolean(window.localStorage);
}

function readLocal(key: string): string | null {
  if (!hasWindowStorage()) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    reportStorageError();
    return null;
  }
}

function writeLocal(key: string, value: string): void {
  if (!hasWindowStorage()) return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    reportStorageError();
  }
}

function removeLocal(key: string): void {
  if (!hasWindowStorage()) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    reportStorageError();
  }
}

function clearLocal(): void {
  if (!hasWindowStorage()) return;
  try {
    window.localStorage.clear();
  } catch {
    reportStorageError();
  }
}

class TauriStoreAdapter implements IStorageAdapter {
  private store: LazyStore | null = null;
  private memoryFallback: Map<string, string> = new Map();
  private persistSession = true;

  constructor(storeFileName = 'jrs-desktop-store.json') {
    try {
      this.store = new LazyStore(storeFileName);
    } catch {
      this.store = null;
    }
  }

  private async persistToStore(key: string, value: string): Promise<void> {
    try {
      if (this.store) {
        await this.store.set(key, value);
        await this.store.save();
      }
    } catch {
      reportStorageError();
    }
  }

  private async deleteFromStore(key: string): Promise<void> {
    try {
      if (this.store) {
        await this.store.delete(key);
        await this.store.save();
      }
    } catch {
      reportStorageError();
    }
  }

  private async clearStore(): Promise<void> {
    try {
      if (this.store) {
        await this.store.clear();
        await this.store.save();
      }
    } catch {
      reportStorageError();
    }
  }

  async setSessionPersistence(persist: boolean): Promise<void> {
    if (persist) {
      this.persistSession = true;
      return;
    }

    for (const key of ['jrs_access_token', 'jrs_refresh_token']) {
      removeLocal(key);
      this.memoryFallback.delete(key);
      if (this.store) {
        await this.store.delete(key);
        await this.store.save();
      }
    }
    this.persistSession = false;
  }

  async getItem(key: string): Promise<string | null> {
    try {
      if (this.store) {
        const val = await this.store.get<string>(key);
        if (val !== undefined && val !== null) {
          return val;
        }
      }
    } catch {
      reportStorageError();
    }

    // Fall back to localStorage if Tauri store returned null or failed.
    const localVal = readLocal(key);
    if (localVal !== null) return localVal;

    return this.memoryFallback.get(key) ?? null;
  }

  async setItem(key: string, value: string): Promise<void> {
    this.memoryFallback.set(key, value);

    const isSessionToken =
      key === 'jrs_access_token' || key === 'jrs_refresh_token';
    if (isSessionToken && !this.persistSession) return;

    // Persist regular app state and opted-in session tokens for restart recovery.
    writeLocal(key, value);

    await this.persistToStore(key, value);
  }

  async removeItem(key: string): Promise<void> {
    removeLocal(key);
    this.memoryFallback.delete(key);
    await this.deleteFromStore(key);
  }

  async clear(): Promise<void> {
    clearLocal();
    this.memoryFallback.clear();
    await this.clearStore();
  }
}

export const tauriStoreAdapter = new TauriStoreAdapter();
