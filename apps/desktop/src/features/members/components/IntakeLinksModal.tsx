import { useRegistrationLinksQuery, useTranslation } from '@jrs/client-core';
import type { IRegistrationLink } from '@jrs/shared';
import { Link, Plus, ShareNetwork } from '@phosphor-icons/react';
import type React from 'react';
import { useId, useState } from 'react';
import { AppModal } from '../../../components/AppModal';
import { ModalHeader } from '../../../components/ModalHeader';
import { QueryErrorNotice } from '../../../components/QueryErrorNotice';
import { SegmentedTabs } from '../../../components/SegmentedTabs';
import { CreateLinkForm } from './intake-links/CreateLinkForm';
import { LinksList } from './intake-links/LinksList';

interface IntakeLinksModalProps {
  onClose: () => void;
  townId?: string;
  townName: string;
  townCode: string;
}

const isLinkActive = (link: IRegistrationLink) =>
  link.isActive && new Date(link.expiresAt) > new Date();

export const IntakeLinksModal: React.FC<IntakeLinksModalProps> = ({
  onClose,
  townId,
  townName,
  townCode,
}) => {
  const { t } = useTranslation();
  const titleId = useId();
  const [activeTab, setActiveTab] = useState<'create' | 'list'>('create');
  const [newLinkId, setNewLinkId] = useState<string>();
  const linksQuery = useRegistrationLinksQuery(townId);
  const links = linksQuery.data ?? [];

  return (
    <AppModal
      isOpen
      onClose={onClose}
      closeOnEscape
      aria-labelledby={titleId}
      panelClassName="relative w-full max-w-2xl bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden max-h-[90vh]"
    >
      <ModalHeader
        icon={Link}
        title={t('members:intakeLinks.modalTitle')}
        subtitle={t('members:intakeLinks.modalSubtitle', {
          town: townName,
          code: townCode,
        })}
        titleId={titleId}
        onClose={onClose}
      />

      <div className="px-6 py-2.5 flex justify-center border-b border-surface-container shrink-0">
        <SegmentedTabs
          tabs={[
            {
              id: 'create',
              label: t('members:intakeLinks.tabGenerate'),
              icon: Plus,
            },
            {
              id: 'list',
              label: t('members:intakeLinks.tabActiveLinks', {
                count: links.filter(isLinkActive).length,
              }),
              icon: ShareNetwork,
            },
          ]}
          activeId={activeTab}
          onChange={setActiveTab}
          containerClassName="p-1 rounded-sm border-surface-container-highest"
        />
      </div>

      <div className="p-6 overflow-y-auto flex-1 min-h-0">
        {activeTab === 'create' ? (
          <CreateLinkForm
            townId={townId}
            onCreated={(link) => {
              setNewLinkId(link.id);
              setActiveTab('list');
            }}
            onClose={onClose}
          />
        ) : linksQuery.isError ? (
          <QueryErrorNotice onRetry={() => linksQuery.refetch()} />
        ) : linksQuery.isLoading ? (
          <p className="py-12 text-center text-xs text-outline">
            {t('members:intakeLinks.loading')}
          </p>
        ) : (
          <LinksList
            links={links}
            isLinkActive={isLinkActive}
            newLinkId={newLinkId}
            townName={townName}
            onCreateFirst={() => setActiveTab('create')}
          />
        )}
      </div>
    </AppModal>
  );
};
