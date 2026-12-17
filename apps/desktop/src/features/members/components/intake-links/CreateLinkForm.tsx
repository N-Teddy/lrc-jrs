import {
  useCreateRegistrationLinkMutation,
  useTranslation,
} from '@jrs/client-core';
import type { IRegistrationLink } from '@jrs/shared';
import { Plus, ShieldCheck } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { Button } from '../../../../components/Button';
import { useSubmitOnce } from '../../../../hooks/use-submit-once';

interface CreateLinkFormProps {
  townId?: string;
  onCreated: (link: IRegistrationLink) => void;
  onClose: () => void;
}

const LIFESPANS = [
  { hours: 24, key: 'preset24h' },
  { hours: 72, key: 'preset3d' },
  { hours: 168, key: 'preset7d' },
  { hours: 720, key: 'preset30d' },
] as const;

export const CreateLinkForm: React.FC<CreateLinkFormProps> = ({
  townId,
  onCreated,
  onClose,
}) => {
  const { t } = useTranslation();
  const [expiresInHours, setExpiresInHours] = useState<number>(72);
  const createLink = useCreateRegistrationLinkMutation();
  const { run, isRunning } = useSubmitOnce();
  const isGenerating = createLink.isPending || isRunning;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await run(async () => {
      try {
        onCreated(
          await createLink.mutateAsync({ homeTownId: townId, expiresInHours }),
        );
      } catch {
        // HttpService displays the localized API error.
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 py-1">
      <p className="px-3.5 py-2.5 rounded-lg bg-surface border border-peach-container flex items-center gap-2.5 text-[11px] leading-relaxed text-on-surface-variant">
        <ShieldCheck
          size={18}
          weight="duotone"
          className="text-primary-container shrink-0"
        />
        {t('members:intakeLinks.policyDescCompact')}
      </p>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xs font-bold text-on-surface-variant">
          {t('members:intakeLinks.linkLifespanLabel')}
        </legend>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {LIFESPANS.map(({ hours, key }) => {
            const isSelected = expiresInHours === hours;
            return (
              <Button
                variant="custom"
                key={hours}
                aria-pressed={isSelected}
                onClick={() => setExpiresInHours(hours)}
                className={`p-3 rounded-lg border text-left transition-all cursor-pointer flex flex-col gap-1 ${
                  isSelected
                    ? 'bg-surface border-primary-container ring-1 ring-primary-container/20'
                    : 'bg-white border-surface-container-highest hover:bg-surface-container-low'
                }`}
              >
                <span
                  className={`text-xs font-bold ${
                    isSelected ? 'text-primary-container' : 'text-on-surface'
                  }`}
                >
                  {t(`members:intakeLinks.${key}`)}
                </span>
                <span className="text-[10px] text-outline">
                  {t(`members:intakeLinks.${key}Desc`)}
                </span>
              </Button>
            );
          })}
        </div>
        <span className="text-[10px] text-outline">
          {t('members:intakeLinks.autoDeactivate')}
        </span>
      </fieldset>

      <div className="pt-3 flex items-center justify-end gap-3 border-t border-surface-container">
        <Button variant="outline" onClick={onClose}>
          {t('common:cancel')}
        </Button>
        <Button type="submit" loading={isGenerating}>
          {!isGenerating && <Plus size={16} weight="bold" />}
          {isGenerating
            ? t('members:intakeLinks.generating')
            : t('members:intakeLinks.generateButton')}
        </Button>
      </div>
    </form>
  );
};
