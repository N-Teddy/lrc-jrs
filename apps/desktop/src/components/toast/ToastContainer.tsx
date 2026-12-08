import type { ToastItem, ToastType } from '@jrs/client-core';
import { useToast, useTranslation } from '@jrs/client-core';
import {
  CheckCircle,
  Info,
  Warning,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import type React from 'react';
import { Button } from '../Button';

const TOAST_CONFIG: Record<
  ToastType,
  {
    bg: string;
    border: string;
    glow: string;
    progressBar: string;
    badgeBg: string;
    badgeText: string;
    badgeKey: string;
    badgeDefault: string;
    iconColor: string;
    Icon: React.ComponentType<{
      size?: number;
      weight?: 'fill' | 'bold' | 'regular';
      className?: string;
    }>;
  }
> = {
  success: {
    bg: 'bg-white',
    border: 'border-secondary-container',
    glow: 'shadow-[0_10px_25px_-5px_rgba(30,27,25,0.08),0_4px_10px_rgba(30,27,25,0.04)]',
    progressBar: 'bg-brand-secondary',
    badgeBg: 'bg-brand-secondary-subtle border-secondary-container',
    badgeText: 'text-success-text',
    badgeKey: 'common:toast.successTitle',
    badgeDefault: 'Awesome!',
    iconColor: 'text-brand-secondary',
    Icon: CheckCircle,
  },
  error: {
    bg: 'bg-white',
    border: 'border-error-container',
    glow: 'shadow-[0_10px_25px_-5px_rgba(30,27,25,0.08),0_4px_10px_rgba(30,27,25,0.04)]',
    progressBar: 'bg-error',
    badgeBg: 'bg-on-primary-container border-error-container',
    badgeText: 'text-error',
    badgeKey: 'common:toast.errorTitle',
    badgeDefault: 'Error',
    iconColor: 'text-error',
    Icon: WarningCircle,
  },
  warning: {
    bg: 'bg-white',
    border: 'border-[#ffecbf]',
    glow: 'shadow-[0_10px_25px_-5px_rgba(30,27,25,0.08),0_4px_10px_rgba(30,27,25,0.04)]',
    progressBar: 'bg-[#d97706]',
    badgeBg: 'bg-[#fff8ea] border-[#ffecbf]',
    badgeText: 'text-[#9a6400]',
    badgeKey: 'common:toast.warningTitle',
    badgeDefault: 'Warning',
    iconColor: 'text-[#d97706]',
    Icon: Warning,
  },
  info: {
    bg: 'bg-white',
    border: 'border-peach-subtle',
    glow: 'shadow-[0_10px_25px_-5px_rgba(30,27,25,0.08),0_4px_10px_rgba(30,27,25,0.04)]',
    progressBar: 'bg-primary-container',
    badgeBg: 'bg-[#fff5f0] border-peach-subtle',
    badgeText: 'text-primary-container',
    badgeKey: 'common:toast.infoTitle',
    badgeDefault: 'Notice',
    iconColor: 'text-primary-container',
    Icon: Info,
  },
};

export const ToastItemComponent: React.FC<{
  item: ToastItem;
  onDismiss: (id: string) => void;
}> = ({ item, onDismiss }) => {
  const { t, i18n } = useTranslation();
  const config = TOAST_CONFIG[item.type] || TOAST_CONFIG.info;
  const Icon = config.Icon;

  // Multi-language translation resolver: handles raw keys like 'activities:activityUpdatedSuccess'
  const resolveI18n = (text?: string): string => {
    if (!text) return '';
    // If text contains whitespace, it is already a formatted message or translated sentence, not a raw i18n key
    if (/\s/.test(text.trim())) {
      return text;
    }
    // Only resolve if it actually exists in i18n as a key to avoid triggering missingKeyHandler in dev
    if (i18n.exists(text)) {
      const translated = t(text, {
        defaultValue: text,
        ...(item.params || {}),
      });
      if (translated && translated !== text) {
        return translated;
      }
    }
    return text;
  };

  const resolvedTitle = item.title
    ? resolveI18n(item.title)
    : t(config.badgeKey, { defaultValue: config.badgeDefault });

  let resolvedMessage = resolveI18n(item.message);

  // Sanitize raw technical or network errors: never display raw stack/axios errors in toast
  const lowerMsg = (item.message || '').toLowerCase();
  if (
    lowerMsg.includes('network error') ||
    lowerMsg.includes('err_network') ||
    lowerMsg.includes('failed to fetch') ||
    lowerMsg.includes('network request failed') ||
    lowerMsg.includes('econnrefused') ||
    lowerMsg.includes('etimedout') ||
    lowerMsg.includes('timeout')
  ) {
    resolvedMessage = t('errors:ERR_NETWORK', {
      defaultValue:
        'Network connection error. Please verify your internet connection.',
    });
  } else if (
    lowerMsg.includes('axioserror') ||
    lowerMsg.includes('status code 500') ||
    lowerMsg.includes('internal server error') ||
    lowerMsg.includes('cannot post') ||
    lowerMsg.includes('cannot get') ||
    lowerMsg.includes('cannot put') ||
    lowerMsg.includes('cannot patch') ||
    lowerMsg.includes('cannot delete') ||
    lowerMsg.includes('cast to objectid') ||
    lowerMsg.includes('duplicate key') ||
    lowerMsg.includes('e11000') ||
    lowerMsg.includes('syntaxerror') ||
    lowerMsg.includes('typeerror') ||
    lowerMsg.includes('referenceerror')
  ) {
    resolvedMessage = t('errors:ERR_INTERNAL_SERVER', {
      defaultValue: 'A server error occurred. Please try again later.',
    });
  } else if (
    lowerMsg.includes('should not exist') ||
    lowerMsg.includes('must be a') ||
    lowerMsg.includes('must be an') ||
    lowerMsg.includes('must be valid') ||
    lowerMsg.includes('should not be empty') ||
    lowerMsg.includes('cannot be empty') ||
    lowerMsg.includes('must not be empty') ||
    lowerMsg.includes('each value in') ||
    lowerMsg.includes('is not a valid') ||
    lowerMsg.includes('validation failed')
  ) {
    if (lowerMsg.includes('attendance')) {
      resolvedMessage = t('errors:ERR_ATTENDANCE_RECORDING_FAILED', {
        defaultValue: 'Failed to record attendance for the selected members.',
      });
    } else {
      resolvedMessage = t('errors:ERR_VALIDATION_FAILED', {
        defaultValue:
          'Some entered information is invalid or incomplete. Please verify the form and try again.',
      });
    }
  }

  const duration = item.duration ?? 4000;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -20, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -16, scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 450, damping: 28 }}
      role="alert"
      className={`pointer-events-auto relative overflow-hidden flex flex-col rounded-sm border ${config.bg} ${config.border} ${config.glow} max-w-md w-full transition-shadow duration-200`}
    >
      <div className="flex items-start gap-3 p-3.5">
        {/* Type Icon with sleek container */}
        <div
          className={`shrink-0 p-1.5 rounded-sm ${config.badgeBg} border ${config.iconColor}`}
        >
          <Icon size={18} weight="fill" />
        </div>

        {/* Message Content */}
        <div className="flex-1 min-w-0 pr-1">
          <div className="flex items-center gap-2 mb-1">
            <span
              className={`inline-flex items-center px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider border ${config.badgeBg} ${config.badgeText}`}
            >
              {resolvedTitle}
            </span>
          </div>

          <p className="text-xs font-medium text-on-surface leading-relaxed break-words">
            {resolvedMessage}
          </p>

          {item.action && (
            <Button
              variant="custom"
              type="button"
              onClick={() => {
                item.action?.onClick();
                onDismiss(item.id);
              }}
              className="mt-2 inline-flex items-center text-xs font-bold text-primary-container hover:text-[#963711] hover:underline cursor-pointer transition-colors"
            >
              {item.action.label}
            </Button>
          )}
        </div>

        {/* Close Button */}
        <Button
          variant="custom"
          type="button"
          onClick={() => onDismiss(item.id)}
          className="shrink-0 p-1 rounded-sm text-outline hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer"
          aria-label={t('common:toast.dismiss', 'Dismiss notification')}
        >
          <X size={15} weight="bold" />
        </Button>
      </div>

      {/* Animated countdown progress bar */}
      {duration > 0 && (
        <div className="w-full h-0.5 bg-black/5 overflow-hidden">
          <motion.div
            initial={{ width: '100%' }}
            animate={{ width: '0%' }}
            transition={{ duration: duration / 1000, ease: 'linear' }}
            className={`h-full ${config.progressBar}`}
          />
        </div>
      )}
    </motion.div>
  );
};

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useToast();

  return (
    <div
      aria-live="polite"
      className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] flex flex-col items-center gap-2.5 max-w-md w-full pointer-events-none px-4"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((item) => (
          <ToastItemComponent
            key={item.id}
            item={item}
            onDismiss={removeToast}
          />
        ))}
      </AnimatePresence>
    </div>
  );
};
