import { useTranslation } from '@jrs/client-core';
import { Trash, UploadSimple } from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useRef } from 'react';
import { UserAvatar } from '../../../components';
import { Button } from '../../../components/Button';

interface AvatarFieldProps {
  file: File | null;
  onChange: (file: File | null) => void;
  savedUrl?: string | null;
  name: string;
}

export const AvatarField: React.FC<AvatarFieldProps> = ({
  file,
  onChange,
  savedUrl,
  name,
}) => {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const previewUrl = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const handlePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    // So that picking the same file again still counts as a change.
    e.target.value = '';
    if (picked) onChange(picked);
  };

  const pickLabel = file
    ? t('members:modal.avatarChange')
    : savedUrl
      ? t('members:modal.avatarUploadNew')
      : t('members:modal.avatarUpload');

  return (
    <div className="flex items-center gap-4 p-3.5 rounded-xl bg-surface-container-low/80 border border-surface-container-highest">
      <div className="w-16 h-16 rounded-xl border border-[#d1c4bf] bg-white flex items-center justify-center overflow-hidden shadow-2xs shrink-0">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={t('members:form.avatarPreview')}
            className="w-full h-full object-cover"
          />
        ) : (
          <UserAvatar
            avatarUrl={savedUrl}
            name={name || t('members:modal.defaultMemberName')}
            size="xl"
          />
        )}
      </div>

      <div className="flex flex-col gap-1 min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-on-surface">
            {t('members:modal.avatarTitle')}
          </span>
          {file && (
            <span className="text-[10px] font-bold text-success-text bg-secondary-container px-2 py-0.5 rounded-sm">
              {t('members:modal.avatarNewSelected')}
            </span>
          )}
        </div>
        <p className="text-[11px] text-outline leading-tight">
          {t(file ? 'members:modal.avatarNewDesc' : 'members:modal.avatarDesc')}
        </p>
        <div className="flex items-center gap-2 mt-1">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handlePick}
            className="hidden"
          />
          <Button
            variant="custom"
            onClick={() => inputRef.current?.click()}
            className="px-2.5 py-1 rounded-md bg-white border border-surface-container-highest hover:bg-on-primary-container hover:border-primary-container text-on-surface hover:text-primary-container text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <UploadSimple size={13} weight="bold" />
            <span>{pickLabel}</span>
          </Button>
          {file && (
            <Button
              variant="custom"
              onClick={() => onChange(null)}
              className="px-2.5 py-1 rounded-md bg-error-container hover:bg-peach-border text-error text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer"
            >
              <Trash size={13} weight="bold" />
              <span>{t('members:modal.avatarReset')}</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
