import type { Icon } from '@phosphor-icons/react';
import type React from 'react';
import { useId } from 'react';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';

interface SessionNoticeModalProps {
  icon: Icon;
  iconClassName: string;
  badge: string;
  title: string;
  description: string;
  children: React.ReactNode;
  actionIcon: Icon;
  actionLabel: string;
  onAction: () => void;
}

/** Why the person was signed out. The only way on is the button. */
export function SessionNoticeModal({
  icon: NoticeIcon,
  iconClassName,
  badge,
  title,
  description,
  children,
  actionIcon: ActionIcon,
  actionLabel,
  onAction,
}: SessionNoticeModalProps): React.ReactElement {
  const titleId = useId();
  return (
    <AppModal
      isOpen
      aria-labelledby={titleId}
      panelClassName="w-full max-w-md rounded-xl border border-surface-container-highest bg-white p-8 shadow-2xl text-center flex flex-col items-center gap-5"
    >
      <div
        className={`w-16 h-16 rounded-xl flex items-center justify-center shadow-inner ${iconClassName}`}
      >
        <NoticeIcon size={36} weight="fill" />
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-error">
          {badge}
        </span>
        <h2 id={titleId} className="text-xl font-bold text-on-surface">
          {title}
        </h2>
      </div>

      <p className="text-sm leading-relaxed text-on-surface-variant">
        {description}
      </p>

      <div className="w-full bg-surface-container-low rounded-lg p-4 border border-surface-container-highest text-xs">
        {children}
      </div>

      <Button size="lg" onClick={onAction} className="w-full">
        <ActionIcon size={18} weight="bold" />
        {actionLabel}
      </Button>
    </AppModal>
  );
}
