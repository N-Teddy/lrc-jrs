import type React from 'react';

export type InputSize = 'sm' | 'md' | 'lg';

export interface InputProps
  extends Omit<React.ComponentProps<'input'>, 'size'> {
  /** 'custom' renders only the provided className with no built-in styling. */
  variant?: 'default' | 'custom';
  size?: InputSize;
}

const BASE =
  'w-full rounded-sm border border-surface-container-highest bg-surface-container-low text-on-surface placeholder:text-outline outline-none transition focus:bg-white focus:border-primary-container focus:ring-2 focus:ring-primary-container/15';

const SIZES: Record<InputSize, string> = {
  sm: 'h-9 px-3 text-xs',
  md: 'h-10 px-3.5 text-xs',
  lg: 'h-12 px-4 text-sm',
};

export function Input({
  variant = 'default',
  size = 'md',
  className = '',
  type = 'text',
  ...props
}: InputProps): React.ReactElement {
  return (
    <input
      type={type}
      className={
        variant === 'custom' ? className : `${BASE} ${SIZES[size]} ${className}`
      }
      {...props}
    />
  );
}
