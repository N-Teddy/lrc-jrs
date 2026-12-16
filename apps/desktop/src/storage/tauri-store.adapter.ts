import { type IStorageAdapter, i18n, toast } from '@jrs/client-core';
import { LazyStore } from '@tauri-apps/plugin-store';

const SESSION_KEYS = ['jrs_access_token', 'jrs_refresh_token'];

/** Earlier versions also kept a copy of these in the webview's localStorage. */
const OLD_LOCAL_KEYS = [
  ...SESSION_KEYS,
  'jrs_user',
  'jrs_active_town_id',
  'jrs_cached_towns',
  'jrs_react_query_cache',
  'jrs_language',
];

export function removeOldLocalCopies(): void {
  for (const key of OLD_LOCAL_KEYS) localStorage.removeItem(key);
}

/**
 * Keeps values in memory and in the app's own file. If the file can't be used,
 * the app keeps working until it is closed, and the person is told once.
 */
class TauriStoreAdapter implements IStorageAdapter {
  private readonly store = new LazyStore('jrs-desktop-store.json');
  private readonly memory = new Map<string, string>();
  private persistSession = true;
  private hasReportedError = false;

  async getItem(key: string): Promise<string | null> {
    const known = this.memory.get(key);
    if (known !== undefined) return known;

    const stored = await this.attempt(() => this.store.get<string>(key));
    return stored ?? null;
  }

  async setItem(key: string, value: string): Promise<void> {
    this.memory.set(key, value);
    if (SESSION_KEYS.includes(key) && !this.persistSession) return;

    await this.attempt(async () => {
      await this.store.set(key, value);
      await this.store.save();
    });
  }

  async removeItem(key: string): Promise<void> {
    this.memory.delete(key);
    await this.attempt(async () => {
      await this.store.delete(key);
      await this.store.save();
    });
  }

  /** Without persistence, the session ends when the app is closed. */
  async setSessionPersistence(persist: boolean): Promise<void> {
    this.persistSession = persist;
    if (persist) return;
    for (const key of SESSION_KEYS) await this.removeItem(key);
  }

  private async attempt<T>(action: () => Promise<T>): Promise<T | undefined> {
    try {
      return await action();
    } catch (error) {
      if (!this.hasReportedError) {
        this.hasReportedError = true;
        console.warn('[Storage] The store file cannot be used:', error);
        toast.error(i18n.t('common:errors.storageUnavailable'));
      }
      return undefined;
    }
  }
}

export const tauriStoreAdapter = new TauriStoreAdapter();
