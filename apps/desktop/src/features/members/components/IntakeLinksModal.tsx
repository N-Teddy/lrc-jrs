import {
  useCreateRegistrationLinkMutation,
  useDeactivateRegistrationLinkMutation,
  useRegistrationLinksQuery,
  useTranslation,
} from '@jrs/client-core';
import type { IRegistrationLink } from '@jrs/shared';
import { Link, Plus, ShareNetwork, X } from '@phosphor-icons/react';
import type React from 'react';
import { useState } from 'react';
import { AppModal } from '../../../components/AppModal';
import { Button } from '../../../components/Button';
import { SegmentedTabs } from '../../../components/SegmentedTabs';
import { CreatedLinkBanner } from './intake-links/CreatedLinkBanner';
import { CreateLinkForm } from './intake-links/CreateLinkForm';
import {
  type CopiedItem,
  copyTextToClipboard,
  getPublicLinkUrl,
  openExternalLink,
} from './intake-links/intake-links.utils';
import { LinksList } from './intake-links/LinksList';

interface IntakeLinksModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeTownId?: string;
  activeTownName: string;
  activeTownCode: string;
}

export const IntakeLinksModal: React.FC<IntakeLinksModalProps> = ({
  isOpen,
  onClose,
  activeTownId,
  activeTownName,
  activeTownCode,
}) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'create' | 'list'>('create');
  const [copiedItem, setCopiedItem] = useState<CopiedItem | null>(null);

  // Form State
  const [expiresInHours, setExpiresInHours] = useState<number>(72); // 3 days default
  const [createdSuccessLink, setCreatedSuccessLink] =
    useState<IRegistrationLink | null>(null);

  // Queries & Mutations
  const { data: links = [], isLoading: isLinksLoading } =
    useRegistrationLinksQuery(activeTownId);
  const createLinkMutation = useCreateRegistrationLinkMutation();
  const deactivateLinkMutation = useDeactivateRegistrationLinkMutation();

  if (!isOpen) return null;

  const handleCopyLink = async (token: string, id: string = token) => {
    const url = getPublicLinkUrl(token);
    await copyTextToClipboard(url);
    setCopiedItem({ id, type: 'link' });
    setTimeout(() => setCopiedItem(null), 2500);
  };

  const handleCopyCode = async (token: string, id: string = token) => {
    await copyTextToClipboard(token);
    setCopiedItem({ id, type: 'code' });
    setTimeout(() => setCopiedItem(null), 2500);
  };

  const handleShareWhatsApp = async (link: IRegistrationLink) => {
    const url = getPublicLinkUrl(link.token);
    const message = `Bonjour ! Voici le lien officiel pour soumettre votre inscription auprès de la communauté LRC (${activeTownName}) :\n\n${url}\n\nCode d'invitation: ${link.token}\n\nCe lien est valide pour une durée limitée. Merci de renseigner vos coordonnées.`;
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    await openExternalLink(whatsappUrl);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const res = await createLinkMutation.mutateAsync({
        homeTownId: activeTownId,
        expiresInHours,
      });

      setCreatedSuccessLink(res);
      setActiveTab('list');
    } catch {
      // HttpService displays the localized API error.
    }
  };

  const handleDeactivate = async (linkId: string) => {
    if (
      !window.confirm(
        t(
          'members:intakeLinks.deactivateConfirm',
          'Are you sure you want to deactivate this self-entry link immediately? Anyone attempting to use it will no longer be able to submit their information.',
        ),
      )
    ) {
      return;
    }

    try {
      await deactivateLinkMutation.mutateAsync(linkId);
    } catch (err: any) {
      alert(
        err?.message ||
          t(
            'members:intakeLinks.deactivateError',
            'Failed to deactivate link.',
          ),
      );
    }
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      overlayClassName="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/60 backdrop-blur-xs animate-in fade-in duration-200"
      panelClassName="relative w-full max-w-2xl my-auto bg-white rounded-xl border border-surface-container-highest shadow-2xl flex flex-col overflow-hidden max-h-[90vh]"
    >
      {/* Header */}
      <div className="p-6 pb-4 flex items-start justify-between border-b border-surface-container bg-gradient-to-r from-white via-white to-surface-container-low shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-on-primary-container border border-peach-container flex items-center justify-center text-primary-container shrink-0 shadow-2xs">
            <Link size={24} weight="duotone" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-on-surface">
                {t('members:intakeLinks.modalTitle', 'Member Self-Entry Links')}
              </h2>
              <span className="px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold bg-surface-container-low text-primary-container border border-surface-container-highest">
                {activeTownName} ({activeTownCode})
              </span>
            </div>
            <p className="text-xs text-outline mt-0.5">
              {t('members:intakeLinks.modalSubtitle', {
                town: activeTownName,
                code: activeTownCode,
                defaultValue: `Generate shareable, expiring invitation links so prospective youth can enter their own information into ${activeTownName}.`,
              })}
            </p>
          </div>
        </div>
        <Button
          variant="custom"
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface transition-colors cursor-pointer"
        >
          <X size={16} />
        </Button>
      </div>

      {/* Centralized & Redesigned Tab Switcher */}
      <div className="px-6 py-2.5 flex items-center justify-center border-b border-surface-container bg-[#fdfbf9] shrink-0">
        <SegmentedTabs
          tabs={[
            {
              id: 'create',
              label: t('members:intakeLinks.tabGenerate', 'Create New Link'),
              icon: Plus,
              iconSize: 14,
              activeIconWeight: 'bold',
              inactiveIconWeight: 'bold',
            },
            {
              id: 'list',
              label: t('members:intakeLinks.tabActiveLinks', {
                count: links.length,
                defaultValue: `Active & Past Links (${links.length})`,
              }),
              icon: ShareNetwork,
              iconSize: 14,
              activeIconWeight: 'bold',
              inactiveIconWeight: 'bold',
            },
          ]}
          activeId={activeTab}
          onChange={(id) => {
            setActiveTab(id);
            if (id === 'create') setCreatedSuccessLink(null);
          }}
          size="md"
          containerClassName="inline-flex items-center border-surface-container-highest/80 p-1 rounded-lg"
          activeClassName="bg-white text-primary-container shadow-xs"
          inactiveClassName="text-outline hover:text-on-surface-variant"
        />
      </div>

      {/* Modal Body */}
      <div className="p-6 overflow-y-auto flex-1 min-h-0">
        {activeTab === 'create' ? (
          <CreateLinkForm
            expiresInHours={expiresInHours}
            onExpiresInHoursChange={setExpiresInHours}
            onSubmit={handleCreate}
            isPending={createLinkMutation.isPending}
            onClose={onClose}
          />
        ) : (
          <div className="flex flex-col gap-4">
            {/* If newly created link */}
            {createdSuccessLink && (
              <CreatedLinkBanner
                link={createdSuccessLink}
                copiedItem={copiedItem}
                onCopyLink={handleCopyLink}
                onCopyCode={handleCopyCode}
                onShareWhatsApp={handleShareWhatsApp}
                onPreview={(token) =>
                  void openExternalLink(getPublicLinkUrl(token))
                }
              />
            )}

            {/* Links Table / List */}
            <LinksList
              links={links}
              isLoading={isLinksLoading}
              copiedItem={copiedItem}
              onCopyLink={handleCopyLink}
              onCopyCode={handleCopyCode}
              onShareWhatsApp={handleShareWhatsApp}
              onDeactivate={handleDeactivate}
              onCreateFirst={() => setActiveTab('create')}
            />
          </div>
        )}
      </div>
    </AppModal>
  );
};
