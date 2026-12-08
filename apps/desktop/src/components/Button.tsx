import type React from 'react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'danger'
  | 'ghost'
  | 'icon'
  | 'custom';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and disables the button. */
  loading?: boolean;
}

const BASE =
  'inline-flex items-center justify-center gap-2 font-bold transition-all cursor-pointer select-none disabled:cursor-not-allowed disabled:opacity-50 rounded-sm active:scale-[0.98]';

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-primary-container hover:bg-brand-primary-hover text-white shadow-xs',
  secondary:
    'bg-surface-container-low hover:bg-on-primary-container border border-peach-container text-primary-container shadow-xs',
  outline:
    'bg-white border border-surface-container-highest text-on-surface-variant hover:bg-surface-container',
  danger: 'bg-error hover:bg-on-error-container text-white shadow-xs',
  ghost: 'text-on-surface-variant hover:bg-surface-container',
  icon: 'bg-surface-container-low hover:bg-on-primary-container border border-peach-container text-primary-container shadow-xs',
  custom: '',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[11px]',
  md: 'h-10 px-4 text-xs',
  lg: 'h-11 px-5 text-sm',
  icon: 'h-10 w-10 p-0',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps): React.ReactElement {
  const isIcon = variant === 'icon' || size === 'icon';
  const isCustom = variant === 'custom';

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={
        isCustom
          ? className
          : `${BASE} ${VARIANTS[variant]} ${isIcon ? SIZES.icon : SIZES[size]} ${className}`
      }
      {...props}
    >
      {loading && (
        <span
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
