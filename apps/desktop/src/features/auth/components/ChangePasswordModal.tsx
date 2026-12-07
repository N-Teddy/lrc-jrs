import { useTranslation } from '@jrs/client-core';
import {
  Check,
  CheckCircle,
  CircleNotch,
  Eye,
  EyeSlash,
  Key,
  Lock,
  LockKey,
  WarningCircle,
  X,
  XCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import { useChangePassword } from '../hooks/use-change-password';
import { PasswordRequirements } from './PasswordRequirements';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { t } = useTranslation();
  const {
    currentPassword,
    handleCurrentPasswordChange,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    showCurrentPassword,
    toggleShowCurrentPassword,
    showNewPassword,
    toggleShowNewPassword,
    showConfirmPassword,
    toggleShowConfirmPassword,
    errorMessage,
    showSuccessToast,
    rules,
    strength,
    passwordsMatch,
    isReused,
    isSubmitDisabled,
    isPending,
    handleClose,
    handleSubmit,
  } = useChangePassword({
    onClose,
    onSuccess,
  });

  if (!isOpen) return null;

  const strengthLabel = t(
    `auth:rules.strength.${strength.label.toLowerCase()}`,
    {
      defaultValue: strength.label,
    },
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-pw-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/60 p-4 backdrop-blur-[2px] animate-fadeIn"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-xl rounded-xl border border-surface-container-highest bg-white p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-surface-container-low">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-surface-container-low text-primary-container flex items-center justify-center">
              <Key size={22} weight="fill" />
            </div>
            <div>
              <h2
                id="change-pw-title"
                className="text-xl font-bold text-on-surface"
              >
                {t('auth:changePassword.title')}
              </h2>
              <p className="text-xs text-on-surface-variant">
                {t('auth:changePassword.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1 rounded-md text-outline hover:text-on-surface hover:bg-surface-container-low transition cursor-pointer"
          >
            <X size={20} weight="bold" />
          </button>
        </div>

        {/* Success Toast */}
        {showSuccessToast && (
          <div className="my-4 rounded-lg border border-secondary/20 bg-secondary-container p-4 text-[#00210e] flex items-start gap-3">
            <CheckCircle
              size={22}
              weight="fill"
              className="text-secondary shrink-0 mt-0.5"
            />
            <div>
              <p className="text-xs font-bold">
                {t('auth:changePassword.successTitle')}
              </p>
              <p className="text-[11px] text-success-text mt-0.5">
                {t('auth:changePassword.successDesc')}
              </p>
            </div>
          </div>
        )}

        {/* Error message */}
        {errorMessage && (
          <div className="my-4 rounded-lg border border-error/20 bg-error-container p-3.5 text-xs text-on-error-container flex items-start gap-2.5">
            <WarningCircle
              size={18}
              weight="fill"
              className="shrink-0 mt-0.5 text-error"
            />
            <span className="font-medium">{errorMessage}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Current Password */}
          <div>
            <label
              htmlFor="modal-current-password"
              className="block text-xs font-semibold uppercase tracking-wider text-on-surface"
            >
              {t('auth:changePassword.currentPasswordLabel')}
            </label>
            <div className="relative mt-1.5">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-outline">
                <Lock size={18} weight="bold" />
              </div>
              <input
                id="modal-current-password"
                type={showCurrentPassword ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => handleCurrentPasswordChange(e.target.value)}
                placeholder={t(
                  'auth:changePassword.currentPasswordPlaceholder',
                )}
                className="w-full rounded-md border border-surface-container-highest bg-surface-container-low py-3 pl-11 pr-11 text-sm text-on-surface placeholder-outline outline-none focus:bg-white focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition"
              />
              <button
                type="button"
                onClick={toggleShowCurrentPassword}
                className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-outline hover:text-on-surface"
                tabIndex={-1}
              >
                {showCurrentPassword ? (
                  <EyeSlash size={18} weight="bold" />
                ) : (
                  <Eye size={18} weight="bold" />
                )}
              </button>
            </div>
          </div>

          {/* New Password */}
          <div>
            <label
              htmlFor="modal-new-password"
              className="block text-xs font-semibold uppercase tracking-wider text-on-surface"
            >
              {t('auth:changePassword.newPasswordLabel')}
            </label>
            <div className="relative mt-1.5">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-outline">
                <LockKey size={18} weight="bold" />
              </div>
              <input
                id="modal-new-password"
                type={showNewPassword ? 'text' : 'password'}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t('auth:changePassword.newPasswordPlaceholder')}
                className="w-full rounded-md border border-surface-container-highest bg-surface-container-low py-3 pl-11 pr-11 text-sm text-on-surface placeholder-outline outline-none focus:bg-white focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition"
              />
              <button
                type="button"
                onClick={toggleShowNewPassword}
                className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-outline hover:text-on-surface"
                tabIndex={-1}
              >
                {showNewPassword ? (
                  <EyeSlash size={18} weight="bold" />
                ) : (
                  <Eye size={18} weight="bold" />
                )}
              </button>
            </div>

            {/* Reused Warning */}
            {isReused && (
              <p className="mt-1 text-xs text-tertiary font-medium">
                {t('auth:changePassword.reusedWarning')}
              </p>
            )}

            {/* Strength Meter & Requirements */}
            <div className="mt-3 rounded-lg border border-surface-container-highest bg-surface-container-low p-3.5">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant mb-1.5">
                <span>{t('auth:rules.passwordRequirements')}</span>
                <span className="font-bold text-on-surface">
                  {strengthLabel}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-surface-container-highest overflow-hidden mb-2.5">
                <div
                  className={`h-full ${strength.colorClass} transition-all duration-300`}
                  style={{ width: `${strength.percent}%` }}
                />
              </div>
              <PasswordRequirements rules={rules} />
            </div>
          </div>

          {/* Confirm New Password */}
          <div>
            <label
              htmlFor="modal-confirm-password"
              className="block text-xs font-semibold uppercase tracking-wider text-on-surface"
            >
              {t('auth:changePassword.confirmPasswordLabel')}
            </label>
            <div className="relative mt-1.5">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-outline">
                <LockKey size={18} weight="bold" />
              </div>
              <input
                id="modal-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t(
                  'auth:changePassword.confirmPasswordPlaceholder',
                )}
                className="w-full rounded-md border border-surface-container-highest bg-surface-container-low py-3 pl-11 pr-11 text-sm text-on-surface placeholder-outline outline-none focus:bg-white focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 transition"
              />
              <div className="absolute inset-y-0 right-0 flex items-center pr-3.5">
                {confirmPassword.length > 0 &&
                  (passwordsMatch ? (
                    <CheckCircle
                      size={18}
                      weight="fill"
                      className="text-brand-secondary"
                    />
                  ) : (
                    <XCircle size={18} weight="fill" className="text-error" />
                  ))}
                <button
                  type="button"
                  onClick={toggleShowConfirmPassword}
                  className="ml-1 text-outline hover:text-on-surface"
                  tabIndex={-1}
                >
                  {showConfirmPassword ? (
                    <EyeSlash size={18} weight="bold" />
                  ) : (
                    <Eye size={18} weight="bold" />
                  )}
                </button>
              </div>
            </div>
            {confirmPassword.length > 0 && !passwordsMatch && (
              <p className="mt-1 text-xs text-error">
                {t('auth:changePassword.passwordsDoNotMatch')}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-3 border-t border-surface-container-low">
            <button
              type="button"
              onClick={handleClose}
              className="w-full sm:w-auto px-5 py-2.5 rounded-md border border-surface-container-highest bg-surface-container-low text-xs font-semibold text-on-surface-variant hover:bg-surface-container transition cursor-pointer"
            >
              {t('common:cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitDisabled}
              className="w-full sm:w-auto px-6 py-2.5 rounded-md bg-primary-container text-white text-xs font-bold shadow-sm hover:bg-primary active:scale-[0.99] transition flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {isPending ? (
                <>
                  <CircleNotch size={16} className="animate-spin" />
                  <span>{t('auth:changePassword.updating')}</span>
                </>
              ) : (
                <>
                  <Check size={16} weight="bold" />
                  <span>{t('auth:changePassword.updatePassword')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
