import { type IStorageAdapter, i18n, toast } from '@jrs/client-core';
import { LazyStore } from '@tauri-apps/plugin-store';

const SESSION_KEYS = ['jrs_access_token', 'jrs_refresh_token'];

/**
 * What the signed-in person sees. Without "stay signed in" it is kept in
 * memory only, so nothing about them stays on the computer.
 */
const PRIVATE_KEYS = [
  ...SESSION_KEYS,
  'jrs_user',
  'jrs_cached_towns',
  'jrs_react_query_cache',
];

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
  /** Every read and write waits for the start-up clean-up. */
  private readonly ready = this.forgetUnkeptSession();

  async getItem(key: string): Promise<string | null> {
    await this.ready;
    const known = this.memory.get(key);
    if (known !== undefined) return known;

    const stored = await this.attempt(() => this.store.get<string>(key));
    return stored ?? null;
  }

  async setItem(key: string, value: string): Promise<void> {
    await this.ready;
    this.memory.set(key, value);
    if (PRIVATE_KEYS.includes(key) && !this.persistSession) return;

    await this.attempt(async () => {
      await this.store.set(key, value);
      await this.store.save();
    });
  }

  async removeItem(key: string): Promise<void> {
    await this.ready;
    this.memory.delete(key);
    await this.attempt(async () => {
      await this.store.delete(key);
      await this.store.save();
    });
  }

  /** Without persistence, the session ends when the app is closed. */
  async setSessionPersistence(persist: boolean): Promise<void> {
    await this.ready;
    this.persistSession = persist;
    if (persist) return;
    // Kept in memory for this run, taken off the disk.
    await this.deleteFromDisk(PRIVATE_KEYS);
  }

  /**
   * A session that was not kept leaves no token on disk: what an older version
   * saved about that person is removed when the app starts.
   */
  private async forgetUnkeptSession(): Promise<void> {
    const token = await this.attempt(() =>
      this.store.get<string>('jrs_refresh_token'),
    );
    if (token) return;
    await this.deleteFromDisk(PRIVATE_KEYS);
  }

  private async deleteFromDisk(keys: string[]): Promise<void> {
    await this.attempt(async () => {
      for (const key of keys) await this.store.delete(key);
      await this.store.save();
    });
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
