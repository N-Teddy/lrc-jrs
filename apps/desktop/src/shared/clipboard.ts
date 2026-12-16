import { i18n, toast } from '@jrs/client-core';

/** Copies a text, and says so when that fails. Returns whether it worked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    toast.error(i18n.t('common:copyFailed'));
    return false;
  }
}
