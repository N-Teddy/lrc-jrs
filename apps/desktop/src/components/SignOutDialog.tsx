import { useAuth, useTranslation } from '@jrs/client-core';
import { SignOut } from '@phosphor-icons/react';
import type React from 'react';
import { ConfirmDestructiveDialog } from './ConfirmDestructiveDialog';

export const SignOutDialog: React.FC<{ onClose: () => void }> = ({
  onClose,
}) => {
  const { t } = useTranslation('common');
  const { signOut } = useAuth();

  return (
    <ConfirmDestructiveDialog
      isOpen
      onClose={onClose}
      onConfirm={signOut}
      isConfirming={false}
      title={t('common:logOut')}
      subtitle={t('common:confirmLogoutDesc')}
      message={t('common:logoutConfirmBody')}
      confirmLabel={t('common:logOut')}
      confirmIcon={SignOut}
    />
  );
};
