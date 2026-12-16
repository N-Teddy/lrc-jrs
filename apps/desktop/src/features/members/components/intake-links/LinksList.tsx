import {
  useDeactivateRegistrationLinkMutation,
  useTranslation,
} from '@jrs/client-core';
import type { IRegistrationLink } from '@jrs/shared';
import type React from 'react';
import { useState } from 'react';
import emptyLinksSvg from '../../../../assets/illustrations/empty-links.svg';
import { ConfirmDestructiveDialog, EmptyState } from '../../../../components';
import { IntakeLinkCard } from './IntakeLinkCard';

interface LinksListProps {
  links: IRegistrationLink[];
  isLinkActive: (link: IRegistrationLink) => boolean;
  newLinkId?: string;
  townName: string;
  onCreateFirst: () => void;
}

export const LinksList: React.FC<LinksListProps> = ({
  links,
  isLinkActive,
  newLinkId,
  townName,
  onCreateFirst,
}) => {
  const { t } = useTranslation();
  const [linkToDeactivate, setLinkToDeactivate] =
    useState<IRegistrationLink | null>(null);
  const deactivateLink = useDeactivateRegistrationLinkMutation();

  if (links.length === 0) {
    return (
      <EmptyState
        imageSrc={emptyLinksSvg}
        title={t('members:intakeLinks.emptyTitle')}
        description={t('members:intakeLinks.emptyDesc')}
        primaryAction={{
          label: t('members:intakeLinks.createFirst'),
          onClick: onCreateFirst,
        }}
        className="py-12"
      />
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {links.map((link) => (
        <IntakeLinkCard
          key={link.id}
          link={link}
          isActive={isLinkActive(link)}
          isNew={link.id === newLinkId && isLinkActive(link)}
          townName={townName}
          onDeactivate={() => setLinkToDeactivate(link)}
        />
      ))}

      {linkToDeactivate && (
        <ConfirmDestructiveDialog
          isOpen
          onClose={() => setLinkToDeactivate(null)}
          onConfirm={async () => {
            await deactivateLink.mutateAsync(linkToDeactivate.id);
          }}
          isConfirming={deactivateLink.isPending}
          title={t('members:intakeLinks.deactivateTitle')}
          subtitle={linkToDeactivate.token}
          message={t('members:intakeLinks.deactivateConfirm')}
          confirmLabel={t('members:intakeLinks.deactivate')}
        />
      )}
    </div>
  );
};
