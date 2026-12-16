import { useTranslation } from '@jrs/client-core';
import { CheckCircle, Circle } from '@phosphor-icons/react';
import type React from 'react';
import {
  calculatePasswordStrength,
  type PasswordRule,
} from '../utils/password.utils';

interface PasswordRequirementsProps {
  password: string;
  rules: PasswordRule[];
}

export const PasswordRequirements: React.FC<PasswordRequirementsProps> = ({
  password,
  rules,
}) => {
  const { t } = useTranslation();
  const strength = calculatePasswordStrength(password, rules);

  return (
    <div className="rounded-md border border-surface-container-highest bg-surface-container-low p-3.5">
      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant mb-1.5">
        <span>{t('auth:rules.passwordRequirements')}</span>
        <span className="font-bold text-on-surface">
          {t(`auth:rules.strength.${strength.level}`)}
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-surface-container-highest overflow-hidden mb-2.5">
        <div
          className={`h-full ${strength.colorClass} transition-all duration-300`}
          style={{ width: `${strength.percent}%` }}
        />
      </div>
      <ul className="space-y-1.5 text-xs">
        {rules.map((rule) => (
          <li
            key={rule.id}
            className={`flex items-center gap-2 transition-colors duration-200 ${
              rule.met ? 'text-brand-secondary font-medium' : 'text-text-subtle'
            }`}
          >
            {rule.met ? (
              <CheckCircle size={15} weight="fill" className="shrink-0" />
            ) : (
              <Circle size={15} className="text-border-card shrink-0" />
            )}
            <span>{t(`auth:rules.${rule.id}`)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
