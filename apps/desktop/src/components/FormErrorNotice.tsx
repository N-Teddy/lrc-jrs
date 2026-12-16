import { Warning } from '@phosphor-icons/react';
import type React from 'react';

export function FormErrorNotice({
  message,
}: {
  message: string | null;
}): React.ReactElement | null {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="p-3.5 rounded-lg bg-error-container border border-peach-border text-error text-xs font-semibold flex items-center gap-2"
    >
      <Warning size={18} className="shrink-0" />
      <span>{message}</span>
    </div>
  );
}
