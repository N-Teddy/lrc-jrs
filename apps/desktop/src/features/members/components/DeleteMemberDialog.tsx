import { useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import type React from 'react';
import { ConfirmDestructiveDialog } from '../../../components/ConfirmDestructiveDialog';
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

  if (!member) return null;

  return (
    <ConfirmDestructiveDialog
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={() => onConfirmDelete(member.id)}
      isConfirming={isDeleting}
      title={t('members:table.deactivateMember')}
      subtitle={t(
        'members:table.deactivateSubtitle',
        'Member deactivation confirmation',
      )}
      message={t('members:accessModal.deactivateConfirmation', {
        name: member.fullName,
      })}
      confirmLabel={t('common:confirm')}
      confirmingLabel={t('members:table.deactivating', 'Deactivating...')}
    >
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
    </ConfirmDestructiveDialog>
  );
};
