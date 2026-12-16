import { useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import type React from 'react';
import { ConfirmDestructiveDialog } from '../../../components/ConfirmDestructiveDialog';
import { formatCameroonPhone } from '../../../shared/formatting';
import { getRoleDisplayInfo } from '../utils/member-ui.utils';

interface DeleteMemberDialogProps {
  member: IUser;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  isDeleting: boolean;
}

export const DeleteMemberDialog: React.FC<DeleteMemberDialogProps> = ({
  member,
  onClose,
  onConfirm,
  isDeleting,
}) => {
  const { t } = useTranslation();

  return (
    <ConfirmDestructiveDialog
      isOpen
      onClose={onClose}
      onConfirm={onConfirm}
      isConfirming={isDeleting}
      title={t('members:table.deactivateMember')}
      subtitle={t('members:table.deactivateSubtitle')}
      message={t('members:accessModal.deactivateConfirmation', {
        name: member.fullName,
      })}
      confirmingLabel={t('members:table.deactivating')}
    >
      <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
        <span className="font-bold text-xs text-on-surface">
          {member.fullName}
        </span>
        <span className="text-[11px] text-outline">
          {getRoleDisplayInfo(member.role, t).label} •{' '}
          {formatCameroonPhone(member.phoneNumber)}
        </span>
      </div>
    </ConfirmDestructiveDialog>
  );
};
