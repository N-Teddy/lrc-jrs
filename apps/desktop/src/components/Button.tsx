import type React from 'react';

const VARIANTS = {
  primary:
    'bg-primary-container hover:bg-brand-primary-hover text-white shadow-xs',
  secondary:
    'bg-surface-container-low hover:bg-on-primary-container border border-peach-container text-primary-container shadow-xs',
  outline:
    'bg-white border border-surface-container-highest text-on-surface-variant hover:bg-surface-container',
  danger: 'bg-error hover:bg-on-error-container text-white shadow-xs',
  dangerOutline:
    'bg-white border border-error-container text-error hover:bg-error-container/40',
  ghost: 'text-outline hover:text-on-surface hover:bg-surface-container',
  ghostDanger: 'text-outline hover:text-error hover:bg-error-container/60',
};

const SIZES = {
  sm: 'h-8 px-3 text-[11px]',
  md: 'h-10 px-4 text-xs',
  lg: 'h-11 px-5 text-sm',
  /** Only an icon. Give the button a `title`. */
  icon: 'h-8 w-8 shrink-0',
};

const BASE =
  'inline-flex items-center justify-center gap-2 font-bold transition-all cursor-pointer select-none disabled:cursor-not-allowed disabled:opacity-50 rounded-sm active:scale-[0.98]';
const LINK =
  'inline-flex items-center gap-1.5 text-xs font-bold text-primary-container hover:underline cursor-pointer disabled:cursor-not-allowed disabled:opacity-50';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** `link` looks like text. `custom` has no styling of its own. */
  variant?: keyof typeof VARIANTS | 'link' | 'custom';
  size?: keyof typeof SIZES;
  /** Shows a spinner and disables the button. */
  loading?: boolean;
}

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
  const styling =
    variant === 'custom'
      ? ''
      : variant === 'link'
        ? LINK
        : `${BASE} ${VARIANTS[variant]} ${SIZES[size]}`;

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${styling} ${className}`.trim()}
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
