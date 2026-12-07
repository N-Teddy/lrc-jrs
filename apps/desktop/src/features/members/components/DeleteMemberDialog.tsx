import { useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import { Trash, Warning, X } from '@phosphor-icons/react';
import type React from 'react';
import { formatCameroonPhone } from '../../../shared/formatting';

interface DeleteMemberDialogProps {
  isOpen: boolean;
  onClose: () => void;
  member: IUser | null;
  onConfirmDelete: (id: string) => Promise<void>;
  isDeleting: boolean;
}

export const DeleteMemberDialog: React.FC<DeleteMemberDialogProps> = ({
  isOpen,
  onClose,
  member,
  onConfirmDelete,
  isDeleting,
}) => {
  const { t } = useTranslation();

  if (!isOpen || !member) return null;

  const handleConfirm = async () => {
    await onConfirmDelete(member.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-text-primary/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-md my-auto bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 flex items-start justify-between border-b border-surface-container bg-[#faf8f6]/50 rounded-t-xl">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-error-container border border-peach-border text-error flex items-center justify-center shrink-0 shadow-xs">
              <Warning size={22} weight="fill" />
            </div>
            <div className="flex flex-col">
              <h3 className="text-base font-bold text-on-surface">
                {t('members:table.deactivateMember')}
              </h3>
              <p className="text-xs text-outline">
                Member deactivation confirmation
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-md bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-outline hover:text-on-surface transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 flex flex-col gap-4">
          <p className="text-xs text-on-surface-variant leading-relaxed">
            {t('members:accessModal.deactivateConfirmation', {
              name: member.fullName,
            })}
          </p>

          <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
            <span className="font-bold text-xs text-on-surface">
              {member.fullName}
            </span>
            <div className="flex items-center gap-2 text-[11px] text-outline">
              <span>Role: {member.role}</span>
              <span>•</span>
              <span>Phone: {formatCameroonPhone(member.phoneNumber)}</span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-surface-container-low border-t border-surface-container-highest flex items-center justify-end gap-2.5 rounded-b-xl">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="px-4 py-2 rounded-md bg-white border border-surface-container-highest text-xs font-bold text-on-surface-variant hover:bg-surface-container transition-colors cursor-pointer"
          >
            {t('common:cancel')}
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleConfirm}
            className="px-4 py-2 bg-error hover:bg-on-error-container text-white rounded-md text-xs font-bold shadow-xs active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer flex items-center gap-2"
          >
            {isDeleting ? (
              <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              <Trash size={15} weight="bold" />
            )}
            <span>{isDeleting ? 'Deactivating...' : t('common:confirm')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
