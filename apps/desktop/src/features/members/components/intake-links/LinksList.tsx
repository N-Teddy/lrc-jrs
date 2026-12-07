import { useTranslation } from '@jrs/client-core';
import type { IRegistrationLink } from '@jrs/shared';
import type React from 'react';
import emptyLinksSvg from '../../../../assets/illustrations/empty-links.svg';
import { EmptyState } from '../../../../components';
import { IntakeLinkCard } from './IntakeLinkCard';
import type { CopiedItem } from './intake-links.utils';

interface LinksListProps {
  links: IRegistrationLink[];
  isLoading: boolean;
  copiedItem: CopiedItem | null;
  onCopyLink: (token: string, id: string) => void;
  onCopyCode: (token: string, id: string) => void;
  onShareWhatsApp: (link: IRegistrationLink) => void;
  onDeactivate: (linkId: string) => void;
  onCreateFirst: () => void;
}

export const LinksList: React.FC<LinksListProps> = ({
  links,
  isLoading,
  copiedItem,
  onCopyLink,
  onCopyCode,
  onShareWhatsApp,
  onDeactivate,
  onCreateFirst,
}) => {
  const { t } = useTranslation('members');

  if (isLoading) {
    return (
      <div className="py-12 flex items-center justify-center text-xs text-outline">
        {t('members:intakeLinks.loading', 'Loading links...')}
      </div>
    );
  }

  if (links.length === 0) {
    return (
      <EmptyState
        imageSrc={emptyLinksSvg}
        title={t('members:intakeLinks.emptyTitle', 'No Intake Links Yet')}
        description={t(
          'members:intakeLinks.emptyDesc',
          'Generate a shareable intake link to invite prospective youth to submit their registration profiles.',
        )}
        primaryAction={{
          label: t('members:intakeLinks.createFirst', 'Create First Link'),
          onClick: onCreateFirst,
        }}
        className="py-12"
      />
    );
  }

  return (
    <div className="flex flex-col gap-2.5 max-h-[420px] overflow-y-auto pr-1">
      {links.map((link) => {
        const isExpired =
          !link.isActive || new Date(link.expiresAt) < new Date();
        return (
          <IntakeLinkCard
            key={link.id}
            link={link}
            isExpired={isExpired}
            copiedItem={copiedItem}
            onCopyLink={onCopyLink}
            onCopyCode={onCopyCode}
            onShareWhatsApp={onShareWhatsApp}
            onDeactivate={onDeactivate}
          />
        );
      })}
    </div>
  );
};
