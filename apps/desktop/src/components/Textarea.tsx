import type React from 'react';

export interface TextareaProps extends React.ComponentProps<'textarea'> {
  /** 'custom' renders only the provided className with no built-in styling. */
  variant?: 'default' | 'custom';
}

const BASE =
  'w-full rounded-sm border border-surface-container-highest bg-surface-container-low p-3.5 text-xs text-on-surface placeholder:text-outline outline-none transition focus:bg-white focus:border-primary-container focus:ring-2 focus:ring-primary-container/15 resize-y';

export function Textarea({
  variant = 'default',
  className = '',
  ...props
}: TextareaProps): React.ReactElement {
  return (
    <textarea
      className={variant === 'custom' ? className : `${BASE} ${className}`}
      {...props}
    />
  );
}
