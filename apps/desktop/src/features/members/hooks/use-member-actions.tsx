import { useAuth, useDeleteMemberMutation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import type React from 'react';
import { useState } from 'react';
import { DeleteMemberDialog } from '../components/DeleteMemberDialog';
import { ManageAccessModal } from '../components/ManageAccessModal';
import { MemberFormModal } from '../components/MemberFormModal';
import { TransferMemberModal } from '../components/TransferMemberModal';
import {
  getMemberPermissions,
  type MemberPermissions,
} from '../utils/member-permissions.utils';

type MemberAction = 'edit' | 'access' | 'transfer' | 'delete';

export interface MemberActions {
  permissionsFor: (member: IUser) => MemberPermissions;
  edit: (member: IUser) => void;
  manageAccess: (member: IUser) => void;
  transfer: (member: IUser) => void;
  remove: (member: IUser) => void;
}

/** What a leader can do to a member. Render `dialogs` once in the page. */
export function useMemberActions(options?: { onDeleted?: () => void }): {
  actions: MemberActions;
  dialogs: React.ReactNode;
} {
  const { user } = useAuth();
  const deleteMember = useDeleteMemberMutation();
  const [open, setOpen] = useState<{
    action: MemberAction;
    member: IUser;
  } | null>(null);
  const start = (action: MemberAction) => (member: IUser) =>
    setOpen({ action, member });
  const close = () => setOpen(null);

  return {
    actions: {
      permissionsFor: (member) => getMemberPermissions(user, member),
      edit: start('edit'),
      manageAccess: start('access'),
      transfer: start('transfer'),
      remove: start('delete'),
    },
    dialogs: (
      <>
        {open?.action === 'edit' && (
          <MemberFormModal member={open.member} onClose={close} />
        )}
        {open?.action === 'access' && (
          <ManageAccessModal member={open.member} onClose={close} />
        )}
        {open?.action === 'transfer' && (
          <TransferMemberModal member={open.member} onClose={close} />
        )}
        {open?.action === 'delete' && (
          <DeleteMemberDialog
            member={open.member}
            onClose={close}
            isDeleting={deleteMember.isPending}
            onConfirm={async () => {
              await deleteMember.mutateAsync(open.member.id);
              options?.onDeleted?.();
            }}
          />
        )}
      </>
    ),
  };
}
