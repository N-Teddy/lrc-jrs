/** False when the app runs in a normal browser, e.g. during development. */
export function isTauri(): boolean {
  return '__TAURI_INTERNALS__' in window || '__TAURI__' in window;
}
