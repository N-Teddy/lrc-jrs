import type React from 'react';
import { Button } from './Button';

export interface EmptyStateAction {
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
}

interface EmptyStateProps {
  imageSrc: string;
  title: string;
  description?: string;
  badge?: string;
  primaryAction?: EmptyStateAction;
  size?: keyof typeof IMAGE_SIZES;
  className?: string;
}

const IMAGE_SIZES = {
  sm: 'w-44 h-36 sm:w-52 sm:h-40',
  md: 'w-64 h-52 sm:w-80 sm:h-60',
  lg: 'w-72 h-56 sm:w-96 sm:h-72 md:w-[420px] md:h-[280px]',
};

export const EmptyState: React.FC<EmptyStateProps> = ({
  imageSrc,
  title,
  description,
  badge,
  primaryAction,
  size = 'lg',
  className = '',
}) => (
  <div
    className={`w-full flex flex-col items-center justify-center text-center animate-in fade-in duration-200 select-none px-4 ${
      size === 'sm' ? 'py-8' : 'py-12 sm:py-16'
    } ${className}`}
  >
    {badge && (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border mb-4 uppercase tracking-wider shadow-2xs bg-secondary-container/50 text-success-text border-success-border">
        {badge}
      </span>
    )}

    <div
      className={`relative mb-6 flex items-center justify-center pointer-events-none ${IMAGE_SIZES[size]}`}
    >
      <img
        src={imageSrc}
        alt=""
        className="w-full h-full object-contain drop-shadow-sm select-none"
        loading="lazy"
      />
    </div>

    <h3 className="text-base sm:text-xl font-bold text-on-surface tracking-tight mb-1.5 max-w-lg text-balance">
      {title}
    </h3>

    {description && (
      <p className="text-xs sm:text-sm text-[#7a625a] max-w-md leading-relaxed text-pretty mb-6">
        {description}
      </p>
    )}

    {primaryAction && (
      <Button
        variant="primary"
        size="lg"
        onClick={primaryAction.onClick}
        className="text-xs sm:text-sm"
      >
        {primaryAction.icon}
        <span>{primaryAction.label}</span>
      </Button>
    )}
  </div>
);
