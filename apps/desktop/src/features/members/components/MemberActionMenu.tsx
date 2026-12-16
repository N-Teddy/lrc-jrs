import { useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import { Eye, Key, PencilSimple, Trash } from '@phosphor-icons/react';
import type React from 'react';
import { RowActionMenu } from '../../../components/RowActionMenu';
import type { MemberActions } from '../hooks/use-member-actions';

interface MemberActionMenuProps {
  member: IUser;
  actions: MemberActions;
  onViewMember: (memberId: string) => void;
}

export const MemberActionMenu: React.FC<MemberActionMenuProps> = ({
  member,
  actions,
  onViewMember,
}) => {
  const { t } = useTranslation();
  const { canEdit, canManageAccess, canDelete } =
    actions.permissionsFor(member);

  return (
    <RowActionMenu
      items={[
        {
          label: t('members:table.viewProfile'),
          icon: Eye,
          onClick: () => onViewMember(member.id),
        },
        canEdit && {
          label: t('members:table.editRecord'),
          icon: PencilSimple,
          onClick: () => actions.edit(member),
        },
        canManageAccess && {
          label: t('members:table.manageAccess'),
          icon: Key,
          onClick: () => actions.manageAccess(member),
        },
        canDelete && {
          label: t('members:table.deactivateMember'),
          icon: Trash,
          tone: 'danger',
          onClick: () => actions.remove(member),
        },
      ]}
    />
  );
};
