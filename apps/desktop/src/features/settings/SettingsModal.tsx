import { AppModal } from '../../components/AppModal';
import { SettingsFeature } from './SettingsFeature';

export function SettingsModal({
  onClose,
  onChangePassword,
  onOpenUpdates,
}: {
  onClose: () => void;
  onChangePassword: () => void;
  onOpenUpdates?: () => void;
}) {
  return (
    <AppModal
      isOpen
      onClose={onClose}
      closeOnEscape
      aria-labelledby="settings-dialog-title"
      panelClassName="relative flex h-[min(640px,calc(100dvh-48px))] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-surface-container-highest bg-white text-on-surface shadow-2xl"
    >
      <SettingsFeature
        onClose={onClose}
        onChangePassword={() => {
          onClose();
          onChangePassword();
        }}
        onOpenUpdates={
          onOpenUpdates &&
          (() => {
            onClose();
            onOpenUpdates();
          })
        }
      />
    </AppModal>
  );
}
