import { useTranslation } from '@jrs/client-core';
import { Clock, Plus, ShieldCheck } from '@phosphor-icons/react';
import type React from 'react';
import { Button } from '../../../../components/Button';

interface CreateLinkFormProps {
  expiresInHours: number;
  onExpiresInHoursChange: (hours: number) => void;
  onSubmit: (e: React.FormEvent) => void;
  isPending: boolean;
  onClose: () => void;
}

export const CreateLinkForm: React.FC<CreateLinkFormProps> = ({
  expiresInHours,
  onExpiresInHoursChange,
  onSubmit,
  isPending,
  onClose,
}) => {
  const { t } = useTranslation();

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5 py-1">
      {/* Compact Information Note */}
      <div className="px-3.5 py-2.5 rounded-lg bg-surface border border-peach-container text-xs flex items-center gap-2.5 text-on-surface-variant">
        <ShieldCheck
          size={18}
          weight="duotone"
          className="text-primary-container shrink-0"
        />
        <span className="text-[11px] leading-relaxed">
          {t('members:intakeLinks.policyDescCompact')}
        </span>
      </div>

      {/* Expiration Hours Preset Cards */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-on-surface-variant">
            {t('members:intakeLinks.linkLifespanLabel')}
          </span>
          <span className="text-[10px] text-outline">
            {t('members:intakeLinks.autoDeactivate')}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            {
              label: t('members:intakeLinks.preset24h'),
              hours: 24,
              desc: t('members:intakeLinks.preset24hDesc'),
            },
            {
              label: t('members:intakeLinks.preset3d'),
              hours: 72,
              desc: t('members:intakeLinks.preset3dDesc'),
              recommended: true,
            },
            {
              label: t('members:intakeLinks.preset7d'),
              hours: 168,
              desc: t('members:intakeLinks.preset7dDesc'),
            },
            {
              label: t('members:intakeLinks.preset30d'),
              hours: 720,
              desc: t('members:intakeLinks.preset30dDesc'),
            },
          ].map((preset) => {
            const isSelected = expiresInHours === preset.hours;
            return (
              <Button
                variant="custom"
                key={preset.hours}
                type="button"
                onClick={() => onExpiresInHoursChange(preset.hours)}
                className={`p-3 rounded-lg border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 relative ${
                  isSelected
                    ? 'bg-surface border-primary-container shadow-2xs ring-1 ring-primary-container/20'
                    : 'bg-white border-surface-container-highest hover:bg-surface-container-low'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-bold ${
                      isSelected ? 'text-primary-container' : 'text-on-surface'
                    }`}
                  >
                    {preset.label}
                  </span>
                  <Clock
                    size={14}
                    weight={isSelected ? 'fill' : 'regular'}
                    className={
                      isSelected ? 'text-primary-container' : 'text-outline'
                    }
                  />
                </div>
                <span className="text-[10px] text-outline">{preset.desc}</span>
                {preset.recommended && (
                  <span className="absolute -top-2 -right-1 px-1.5 py-0.2 rounded-sm text-[9px] font-bold bg-primary-container text-white shadow-2xs">
                    {t('members:intakeLinks.recommended')}
                  </span>
                )}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Submit Button */}
      <div className="pt-3 flex items-center justify-end gap-3 border-t border-surface-container">
        <Button
          variant="custom"
          type="button"
          onClick={onClose}
          className="h-10 px-4 rounded-sm border border-surface-container-highest text-xs font-bold text-outline hover:text-on-surface-variant hover:bg-surface-container-low transition-all cursor-pointer"
        >
          {t('common:cancel')}
        </Button>
        <Button variant="primary" size="md" type="submit" disabled={isPending}>
          <Plus size={16} weight="bold" />
          <span>
            {isPending
              ? t('members:intakeLinks.generating')
              : t('members:intakeLinks.generateButton')}
          </span>
        </Button>
      </div>
    </form>
  );
};
