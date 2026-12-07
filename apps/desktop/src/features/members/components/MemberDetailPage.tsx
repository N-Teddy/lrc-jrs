import {
  toast,
  useAuth,
  useMemberDetailQuery,
  useTownContext,
  useTownsQuery,
  useTranslation,
} from '@jrs/client-core';
import { type IUser, UserRole } from '@jrs/shared';
import {
  ArrowLeft,
  ArrowRight,
  ArrowsLeftRight,
  Buildings,
  CalendarCheck,
  Certificate,
  Check,
  CheckCircle,
  Copy,
  Crown,
  IdentificationCard,
  Key,
  MapPin,
  PencilSimple,
  ShieldCheck,
  Sparkle,
  Swap,
  Trash,
  User,
  WhatsappLogo,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { MemberDetailSkeleton, UserAvatar } from '../../../components';
import { MemberDetailTab } from '../../../constants/enums';
import {
  formatCameroonPhone,
  getCleanDigitsForWhatsApp,
} from '../../../shared/formatting';
import { ChangeTownPcModal } from '../../access/components/ChangeTownPcModal';
import { calculateAge, getRoleDisplayInfo } from '../utils/member-ui.utils';
import { MemberAttendanceHistoryTab } from './MemberAttendanceHistoryTab';
import { TransferTownModal } from './TransferTownModal';

interface MemberDetailPageProps {
  memberId: string;
  onBack: () => void;
  onEdit: (member: IUser) => void;
  onManageAccess: (member: IUser) => void;
  onDelete?: (member: IUser) => void;
  isCurrentUserAp: boolean;
  initialTab?: MemberDetailTab;
}

export const MemberDetailPage: React.FC<MemberDetailPageProps> = ({
  memberId,
  onBack,
  onEdit,
  onManageAccess,
  onDelete,
  isCurrentUserAp,
  initialTab,
}) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { activeTown, canWrite } = useTownContext();
  const { data: member, isLoading, error } = useMemberDetailQuery(memberId);
  const { data: towns = [] } = useTownsQuery();

  const [activeDetailTab, setActiveDetailTab] = useState<MemberDetailTab>(
    initialTab ?? MemberDetailTab.Identity,
  );
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isChangePcOpen, setIsChangePcOpen] = useState(false);

  const townsMap = useMemo(() => new Map(towns.map((t) => [t.id, t])), [towns]);

  const hasAppAccess = member?.account?.hasAppAccess ?? false;
  const isRevoked = member?.account?.isAccessRevoked ?? false;

  // Sync initialTab when provided
  useEffect(() => {
    if (initialTab) {
      setActiveDetailTab(initialTab);
    }
  }, [initialTab]);

  // Auto-switch away from restricted tab if account has no app access
  useEffect(() => {
    if (member && !hasAppAccess && activeDetailTab === MemberDetailTab.Access) {
      setActiveDetailTab(MemberDetailTab.Identity);
    }
  }, [member, hasAppAccess, activeDetailTab]);

  // Evaluate permissions: AP has full access across all hubs;
  // PC can only manage members currently residing in their own assigned hub.
  const isAp = isCurrentUserAp || user?.role === UserRole.AP;
  const memberTownId = member?.homeTownId || member?.homeTown?.id;
  const userTownId = user?.homeTownId;
  const isMemberInUserTown = Boolean(
    memberTownId && userTownId && String(memberTownId) === String(userTownId),
  );
  const canManageMember = isAp || (isMemberInUserTown && canWrite);

  if (isLoading) {
    return <MemberDetailSkeleton />;
  }

  if (error || !member) {
    return (
      <div className="bg-white rounded-xl border border-surface-container-highest p-12 text-center flex flex-col items-center">
        <div className="w-14 h-14 rounded-lg bg-error-container text-error flex items-center justify-center mb-4">
          <User size={28} />
        </div>
        <h3 className="text-lg font-bold text-on-surface mb-2">
          {t('members:detail.memberNotFound', 'Member Not Found')}
        </h3>
        <p className="text-xs text-outline mb-6">
          {t(
            'members:detail.memberNotFoundDesc',
            'The requested member could not be retrieved from the active registry.',
          )}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-md bg-surface-container-low hover:bg-surface-container text-xs font-bold text-on-surface transition-colors cursor-pointer"
        >
          {t('members:detail.backToMembers')}
        </button>
      </div>
    );
  }

  const age = calculateAge(member.dateOfBirth);
  const roleInfo = getRoleDisplayInfo(member.role);
  const formattedPhone = formatCameroonPhone(member.phoneNumber, {
    includeCountryCode: true,
  });
  const cleanDigits = getCleanDigitsForWhatsApp(member.phoneNumber);
  const isEligibleJr = member.isJr ?? (age !== null && age >= 18 && age <= 30);

  const handleCopyEmail = () => {
    if (member.email) {
      navigator.clipboard.writeText(member.email);
      setCopiedEmail(true);
      toast.success(t('common:copiedToClipboard', 'Copied to clipboard'));
      setTimeout(() => setCopiedEmail(false), 1500);
    }
  };

  const handleCopyPhone = () => {
    if (member.phoneNumber) {
      navigator.clipboard.writeText(member.phoneNumber);
      setCopiedPhone(true);
      toast.success(t('common:copiedToClipboard', 'Copied to clipboard'));
      setTimeout(() => setCopiedPhone(false), 1500);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Breadcrumb Bar */}
      <div className="flex items-center gap-2 text-xs text-outline">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 font-bold text-primary-container hover:underline cursor-pointer"
        >
          <ArrowLeft size={16} weight="bold" />
          <span>{t('members:detail.backToMembers')}</span>
        </button>
        <span>/</span>
        <span className="font-semibold text-on-surface truncate">
          {member.fullName}
        </span>
      </div>

      {/* Pending Intake Banner */}
      {member.intakeStatus === 'PENDING_REVIEW' && (
        <div className="p-4 rounded-xl bg-gradient-to-r from-on-primary-container via-white to-white border border-peach-container shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary-container text-white flex items-center justify-center shrink-0 shadow-2xs">
              <ShieldCheck size={22} weight="fill" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-on-surface flex items-center gap-2">
                <span>
                  {t(
                    'members:intake.pendingReviewAlertTitle',
                    'Pending Member Self-Entry',
                  )}
                </span>
                <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-error-container text-error">
                  {t(
                    'members:intake.awaitingApproval',
                    'Awaiting Verification',
                  )}
                </span>
              </h4>
              <p className="text-[11px] text-outline">
                {t(
                  'members:intake.pendingReviewAlertDesc',
                  'This profile was submitted via member self-entry and is awaiting leader verification.',
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 rounded-md bg-primary-container hover:bg-brand-primary-hover text-white text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer flex items-center gap-1.5 self-start sm:self-auto"
          >
            <span>
              {t('members:intake.goToReviewQueue', 'Go to Review Queue')}
            </span>
            <ArrowRight size={14} weight="bold" />
          </button>
        </div>
      )}

      {/* 2. Hero Profile Card */}
      <section className="bg-white rounded-xl border border-surface-container-highest p-6 sm:p-8 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <UserAvatar
            avatarUrl={member.avatarUrl}
            name={member.fullName}
            size="2xl"
          />
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-on-surface tracking-tight">
                {member.fullName}
              </h1>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-sm text-xs font-bold border ${roleInfo.badgeBg} ${roleInfo.badgeText} ${roleInfo.border}`}
              >
                {roleInfo.label}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-surface-container text-on-surface-variant text-xs font-mono font-bold">
                {member.homeTown?.code ?? activeTown?.code ?? 'HUB'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-outline">
              {age !== null && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm font-bold ${
                    isEligibleJr
                      ? 'bg-secondary-container text-success-text'
                      : 'bg-surface-container-low text-outline'
                  }`}
                >
                  <span>{t('members:detail.yearsOld', { age })}</span>
                  {isEligibleJr && (
                    <span>
                      · {t('members:detail.eligibleYouth', 'Eligible Youth')}
                    </span>
                  )}
                </span>
              )}
              <span>•</span>
              <span className="flex items-center gap-1">
                <MapPin size={14} className="text-primary-container" />
                <span>
                  {member.homeTown?.name ?? activeTown?.name ?? 'Assigned Hub'}
                </span>
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 text-brand-secondary font-semibold">
                <CheckCircle size={14} weight="fill" />
                <span>{t('members:detail.statusActive')}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons & Contact Shortcuts */}
        <div className="flex flex-wrap items-center gap-3">
          {/* WhatsApp Direct */}
          {member.isWhatsappVerified && (
            <a
              href={`https://wa.me/${cleanDigits}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 px-3.5 py-2 rounded-md bg-secondary-container hover:bg-success-border text-success-text text-xs font-bold transition-colors cursor-pointer shadow-2xs"
            >
              <WhatsappLogo size={18} weight="fill" />
              <span>WhatsApp</span>
            </a>
          )}

          {/* Edit Profile */}
          {canManageMember && (
            <button
              type="button"
              onClick={() => onEdit(member)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-md bg-white hover:bg-surface-container-low border border-surface-container-highest text-on-surface text-xs font-bold transition-colors cursor-pointer"
            >
              <PencilSimple size={16} />
              <span>{t('common:edit')}</span>
            </button>
          )}

          {/* Transfer Hub */}
          {canManageMember && (
            <button
              type="button"
              onClick={() => setIsTransferModalOpen(true)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-md bg-white hover:bg-surface-container-low border border-surface-container-highest text-on-surface text-xs font-bold transition-colors cursor-pointer"
            >
              <ArrowsLeftRight
                size={16}
                weight="bold"
                className="text-primary-container"
              />
              <span>{t('members:detail.transferHub')}</span>
            </button>
          )}

          {/* Manage Access */}
          {canManageMember && (
            <button
              type="button"
              onClick={() => onManageAccess(member)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-md bg-on-primary-container hover:bg-peach-container border border-peach-border-strong text-primary-container text-xs font-bold transition-colors cursor-pointer shadow-2xs"
            >
              <Key size={16} weight="bold" />
              <span>{t('members:table.manageAccess')}</span>
            </button>
          )}

          {/* Deactivate (AP Only & canManageMember) */}
          {canManageMember && isAp && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(member)}
              title={t('members:table.deactivateMember')}
              className="w-9 h-9 rounded-md hover:bg-error-container text-outline hover:text-error flex items-center justify-center transition-colors cursor-pointer"
            >
              <Trash size={18} />
            </button>
          )}
        </div>
      </section>

      {/* 3. Detail Tabs Strip */}
      <div className="flex items-center justify-center gap-1.5 p-1 rounded-lg bg-surface-container-low w-fit mx-auto border border-surface-container-highest">
        <button
          type="button"
          onClick={() => setActiveDetailTab(MemberDetailTab.Identity)}
          className={`flex items-center justify-center min-w-[140px] gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all cursor-pointer ${
            activeDetailTab === MemberDetailTab.Identity
              ? 'bg-white text-primary-container shadow-xs border border-surface-container-highest'
              : 'text-outline hover:text-on-surface-variant hover:bg-surface-container border border-transparent'
          }`}
        >
          <IdentificationCard
            size={18}
            weight={
              activeDetailTab === MemberDetailTab.Identity ? 'fill' : 'regular'
            }
          />
          <span>{t('members:detail.tabIdentity')}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveDetailTab(MemberDetailTab.Transfers)}
          className={`flex items-center justify-center min-w-[140px] gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all cursor-pointer ${
            activeDetailTab === MemberDetailTab.Transfers
              ? 'bg-white text-primary-container shadow-xs border border-surface-container-highest'
              : 'text-outline hover:text-on-surface-variant hover:bg-surface-container border border-transparent'
          }`}
        >
          <Swap
            size={18}
            weight={
              activeDetailTab === MemberDetailTab.Transfers ? 'bold' : 'regular'
            }
          />
          <span>{t('members:detail.tabRegistry')}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveDetailTab(MemberDetailTab.Attendance)}
          className={`flex items-center justify-center min-w-[140px] gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all cursor-pointer ${
            activeDetailTab === MemberDetailTab.Attendance
              ? 'bg-white text-primary-container shadow-xs border border-surface-container-highest'
              : 'text-outline hover:text-on-surface-variant hover:bg-surface-container border border-transparent'
          }`}
        >
          <CalendarCheck
            size={18}
            weight={
              activeDetailTab === MemberDetailTab.Attendance
                ? 'bold'
                : 'regular'
            }
          />
          <span>{t('members:detail.tabAttendance')}</span>
        </button>

        {hasAppAccess && (
          <button
            type="button"
            onClick={() => setActiveDetailTab(MemberDetailTab.Access)}
            className={`flex items-center justify-center min-w-[140px] gap-2 px-4 py-2 rounded-md text-xs font-bold transition-all cursor-pointer ${
              activeDetailTab === MemberDetailTab.Access
                ? 'bg-white text-primary-container shadow-xs border border-surface-container-highest'
                : 'text-outline hover:text-on-surface-variant hover:bg-surface-container border border-transparent'
            }`}
          >
            <ShieldCheck
              size={18}
              weight={
                activeDetailTab === MemberDetailTab.Access ? 'fill' : 'regular'
              }
            />
            <span>{t('members:detail.tabAccess')}</span>
          </button>
        )}
      </div>

      {/* 4. Tab 1: Personal Identity & Credentials */}
      {activeDetailTab === MemberDetailTab.Identity && (
        <div
          className={`grid grid-cols-1 ${hasAppAccess ? 'lg:grid-cols-3' : ''} gap-6`}
        >
          {/* Identity & Official Status */}
          <div
            className={`${hasAppAccess ? 'lg:col-span-2' : 'w-full'} flex flex-col gap-6`}
          >
            <div className="bg-white rounded-xl border border-surface-container-highest p-6 shadow-xs flex flex-col gap-5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-outline">
                {t('members:detail.identityHeader')}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
                  <span className="text-outline font-medium">
                    {t('members:detail.fullName')}
                  </span>
                  <span className="font-bold text-on-surface text-sm">
                    {member.fullName}
                  </span>
                </div>

                <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
                  <span className="text-outline font-medium">
                    {t('members:modal.gender', 'Gender')}
                  </span>
                  <span className="font-bold text-on-surface text-sm">
                    {member.gender
                      ? t(
                          `members:gender.${member.gender.toLowerCase()}`,
                          member.gender.charAt(0) +
                            member.gender.slice(1).toLowerCase(),
                        )
                      : t('common:notRecorded', 'Not recorded')}
                  </span>
                </div>

                <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
                  <span className="text-outline font-medium">
                    {t('members:modal.dob', 'Date of Birth')}
                  </span>
                  <span className="font-bold text-on-surface text-sm">
                    {member.dateOfBirth
                      ? new Date(member.dateOfBirth).toLocaleDateString(
                          'en-GB',
                          {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                          },
                        )
                      : t('common:notRecorded', 'Not recorded')}
                  </span>
                </div>

                <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
                  <span className="text-outline font-medium">
                    {t('members:modal.integrationDate', 'Integration Date')}
                  </span>
                  <span className="font-bold text-on-surface text-sm">
                    {member.integrationDate
                      ? new Date(member.integrationDate).toLocaleDateString(
                          'en-GB',
                          {
                            month: 'long',
                            year: 'numeric',
                          },
                        )
                      : t('common:notRecorded', 'Not recorded')}
                  </span>
                </div>

                <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
                  <span className="text-outline font-medium">
                    {t('members:table.phone', 'Phone')}
                  </span>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono font-bold text-on-surface text-sm truncate">
                        {formattedPhone || '—'}
                      </span>
                      {member.isWhatsappVerified && (
                        <span
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[10px] font-bold bg-secondary-container text-success-text border border-success-border shrink-0"
                          title="WhatsApp"
                        >
                          <WhatsappLogo size={12} weight="fill" />
                          <span>WhatsApp</span>
                        </span>
                      )}
                    </div>
                    {member.phoneNumber && (
                      <button
                        type="button"
                        onClick={handleCopyPhone}
                        className="text-outline hover:text-primary-container transition-colors cursor-pointer shrink-0"
                        title={
                          copiedPhone
                            ? t('common:copied', 'Copied!')
                            : t('members:detail.copyPhone', 'Copy phone')
                        }
                      >
                        {copiedPhone ? (
                          <Check
                            size={14}
                            className="text-brand-secondary"
                            weight="bold"
                          />
                        ) : (
                          <Copy size={14} />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
                  <span className="text-outline font-medium">
                    {t('members:detail.emailAddress')}
                  </span>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-on-surface truncate">
                      {member.email || t('common:none', 'None')}
                    </span>
                    {member.email && (
                      <button
                        type="button"
                        onClick={handleCopyEmail}
                        className="text-outline hover:text-primary-container transition-colors cursor-pointer"
                        title={
                          copiedEmail
                            ? t('common:copied', 'Copied!')
                            : t('members:detail.copyEmail')
                        }
                      >
                        <Copy size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Account Portal Credentials Side Card (Only for members with app access) */}
          {hasAppAccess && (
            <div className="flex flex-col gap-6">
              <div className="bg-white rounded-xl border border-surface-container-highest p-6 shadow-xs flex flex-col gap-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={20} className="text-primary-container" />
                  <h3 className="text-sm font-bold text-on-surface">
                    {t('members:detail.credentials')}
                  </h3>
                </div>

                <div className="flex flex-col gap-3 text-xs">
                  <div className="flex items-center justify-between py-2 border-b border-surface-container">
                    <span className="text-outline">
                      {t('members:detail.portalAccount')}
                    </span>
                    <span
                      className={`font-bold ${
                        hasAppAccess && !isRevoked
                          ? 'text-brand-secondary'
                          : 'text-outline'
                      }`}
                    >
                      {hasAppAccess && !isRevoked
                        ? t('members:detail.granted')
                        : t('members:detail.notGranted')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2 border-b border-surface-container">
                    <span className="text-outline">
                      {t('members:detail.accountStatus')}
                    </span>
                    <span
                      className={`font-bold ${
                        isRevoked
                          ? 'text-error'
                          : hasAppAccess
                            ? 'text-brand-secondary'
                            : 'text-outline'
                      }`}
                    >
                      {isRevoked
                        ? t('members:detail.suspended')
                        : hasAppAccess
                          ? t('members:detail.active')
                          : t('members:detail.notGranted')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2 border-b border-surface-container">
                    <span className="text-outline">
                      {t('members:detail.registeredOn')}
                    </span>
                    <span className="font-medium text-on-surface">
                      {member.createdAt
                        ? new Date(member.createdAt).toLocaleDateString('en-GB')
                        : '—'}
                    </span>
                  </div>
                </div>

                {canManageMember && (
                  <button
                    type="button"
                    onClick={() => onManageAccess(member)}
                    className="w-full mt-2 py-2.5 px-4 rounded-md bg-surface-container-low hover:bg-surface-container border border-surface-container-highest text-primary-container text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Key size={16} />
                    <span>{t('members:table.manageAccess')}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. Tab 2: Town Registry & Relocation Records */}
      {activeDetailTab === MemberDetailTab.Transfers && (
        <div className="flex flex-col gap-6 animate-in fade-in duration-200">
          {/* Official Hub Registry Passport Header Card */}
          <div className="relative bg-gradient-to-br from-white via-[#fffaf7] to-white rounded-xl border-2 border-peach-container/70 p-6 sm:p-8 shadow-sm overflow-hidden flex flex-col gap-6">
            {/* Background Subtle Watermark */}
            <div className="absolute -right-8 -bottom-8 pointer-events-none opacity-[0.04] text-primary-container">
              <Certificate size={220} weight="fill" />
            </div>

            {/* Passport Top Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-surface-container relative z-10">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center shrink-0 shadow-2xs">
                  <Certificate size={24} weight="duotone" />
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-on-surface tracking-tight">
                      Official Hub Registry & Passport
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-sm text-[10px] font-black uppercase tracking-wider bg-peach-container/60 text-on-peach-container border border-peach-border-strong/50">
                      Registry Index
                    </span>
                  </div>
                  <p className="text-xs text-outline mt-0.5">
                    Official administrative jurisdiction and inter-city
                    relocation ledger across Cameroon.
                  </p>
                </div>
              </div>

              {canManageMember && (
                <button
                  type="button"
                  onClick={() => setIsTransferModalOpen(true)}
                  className="px-4 py-2.5 rounded-md bg-primary-container hover:bg-[#9c421f] text-white text-xs font-bold transition-all flex items-center gap-2 shadow-2xs cursor-pointer self-start sm:self-auto shrink-0"
                >
                  <ArrowsLeftRight size={16} weight="bold" />
                  <span>{t('members:detail.transferHub')}</span>
                </button>
              )}
            </div>

            {/* Official Dual Pillars: Origin Hub -> Current Resident Hub */}
            <div className="grid grid-cols-1 lg:grid-cols-7 gap-4 items-center relative z-10">
              {/* Pillar 1: Origin Hub (3 cols) */}
              <div className="lg:col-span-3 p-5 rounded-lg bg-white border border-peach-container shadow-2xs flex flex-col justify-between gap-3 relative overflow-hidden group">
                <div className="absolute top-0 left-0 right-0 h-1 bg-primary-container" />
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[10px] font-black uppercase tracking-wider bg-on-primary-container text-on-peach-container border border-peach-container">
                    <Sparkle
                      size={12}
                      weight="fill"
                      className="text-primary-container"
                    />
                    Origin Hub
                  </span>
                  <span className="text-sm font-mono font-black text-primary-container bg-on-primary-container px-2.5 py-0.5 rounded-sm border border-peach-container">
                    {member.transferHistory && member.transferHistory.length > 0
                      ? townsMap.get(member.transferHistory[0].fromTownId)
                          ?.code || 'HUB'
                      : (member.homeTown?.code ?? activeTown?.code ?? 'HUB')}
                  </span>
                </div>

                <div>
                  <h4 className="text-xl font-black text-on-surface tracking-tight">
                    {member.transferHistory && member.transferHistory.length > 0
                      ? townsMap.get(member.transferHistory[0].fromTownId)
                          ?.name || 'Origin Hub'
                      : (member.homeTown?.name ??
                        activeTown?.name ??
                        'Origin Hub')}
                  </h4>
                  <div className="flex items-center gap-1.5 text-xs text-outline mt-1">
                    <ShieldCheck size={14} className="text-primary-container" />
                    <span>Original Community Inception</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-surface-container flex items-center justify-between text-[11px] text-on-surface-variant">
                  <span className="font-medium">Inscribed On:</span>
                  <span className="font-bold text-on-surface">
                    {member.createdAt
                      ? new Date(member.createdAt).toLocaleDateString('en-GB')
                      : 'Initial Roll'}
                  </span>
                </div>
              </div>

              {/* Central Journey Indicator (1 col) */}
              <div className="lg:col-span-1 flex flex-col items-center justify-center gap-1.5 py-2">
                <div className="w-10 h-10 rounded-lg bg-surface-container-low border border-surface-container-highest text-primary-container flex items-center justify-center shadow-2xs">
                  <ArrowRight size={18} weight="bold" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider text-outline text-center">
                  {member.transferHistory && member.transferHistory.length > 0
                    ? `${member.transferHistory.length} ${member.transferHistory.length === 1 ? 'Relocation' : 'Relocations'}`
                    : 'Native Seat'}
                </span>
              </div>

              {/* Pillar 2: Current Resident Hub (3 cols) */}
              <div className="lg:col-span-3 p-5 rounded-lg bg-white border border-secondary-container shadow-2xs flex flex-col justify-between gap-3 relative overflow-hidden group">
                <div className="absolute top-0 left-0 right-0 h-1 bg-brand-secondary" />
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[10px] font-black uppercase tracking-wider bg-success-subtle text-success-text border border-secondary-container">
                    <span className="w-2 h-2 rounded-full bg-brand-secondary animate-pulse" />
                    Active Jurisdiction
                  </span>
                  <span className="text-sm font-mono font-black text-brand-secondary bg-success-subtle px-2.5 py-0.5 rounded-sm border border-secondary-container">
                    {member.homeTown?.code ?? activeTown?.code ?? 'HUB'}
                  </span>
                </div>

                <div>
                  <h4 className="text-xl font-black text-on-surface tracking-tight">
                    {member.homeTown?.name ??
                      activeTown?.name ??
                      'Assigned Hub'}
                  </h4>
                  <div className="flex items-center gap-1.5 text-xs text-outline mt-1">
                    <Buildings size={14} className="text-brand-secondary" />
                    <span>Official Current Hub in Cameroon</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-surface-container flex items-center justify-between text-[11px] text-on-surface-variant">
                  <span className="font-medium">Jurisdiction Status:</span>
                  <span className="font-bold text-success-text">
                    Active Roll Member
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Chronological Relocation Ledger */}
          <div className="bg-white rounded-xl border border-surface-container-highest p-6 sm:p-8 shadow-xs flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-surface-container">
              <div>
                <h3 className="text-base font-bold text-on-surface">
                  Transfer Ledger & Hub Endorsements
                </h3>
                <p className="text-xs text-outline mt-0.5">
                  Complete chronological audit record of community transfers,
                  inter-city relocations, and administrative authorizations.
                </p>
              </div>

              <span className="text-xs font-bold text-outline px-3 py-1 rounded-sm bg-surface-container-low border border-surface-container-highest self-start sm:self-auto">
                {(member.transferHistory?.length || 0) + 1} Historical Events
              </span>
            </div>

            {/* Illustrated Timeline */}
            <div className="relative pl-6 before:content-[''] before:absolute before:left-2 before:top-3 before:bottom-3 before:w-0.5 before:bg-surface-container-highest flex flex-col gap-6">
              {/* Dynamic Transfer History Events (most recent first) */}
              {member.transferHistory && member.transferHistory.length > 0 ? (
                [...member.transferHistory].reverse().map((record, idx) => {
                  const fromTown = townsMap.get(record.fromTownId);
                  const toTown = townsMap.get(record.toTownId);
                  const transferIndex = member.transferHistory.length - idx;

                  return (
                    <div
                      key={`${record.transferredAt}-${idx}`}
                      className="relative flex items-start gap-4"
                    >
                      <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-primary-container text-white flex items-center justify-center ring-4 ring-white shadow-xs">
                        <ArrowsLeftRight size={11} weight="bold" />
                      </div>
                      <div className="p-5 rounded-lg bg-white border border-surface-container-highest hover:border-primary-container/40 shadow-2xs hover:shadow-xs transition-all flex-1 flex flex-col gap-3 group">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded-sm text-[10px] font-black uppercase tracking-wider bg-on-primary-container text-primary-container border border-peach-container">
                              Relocation #{transferIndex}
                            </span>
                            <div className="flex items-center gap-2 font-bold text-sm text-on-surface">
                              <span>{fromTown?.name || 'Previous Hub'}</span>
                              <span className="text-xs font-mono text-outline">
                                ({fromTown?.code || '—'})
                              </span>
                              <ArrowRight
                                size={14}
                                weight="bold"
                                className="text-primary-container"
                              />
                              <span>{toTown?.name || 'New Hub'}</span>
                              <span className="text-xs font-mono text-outline">
                                ({toTown?.code || '—'})
                              </span>
                            </div>
                          </div>

                          <span className="text-xs font-bold text-outline shrink-0">
                            {record.transferredAt
                              ? new Date(
                                  record.transferredAt,
                                ).toLocaleDateString('en-GB')
                              : 'Recent'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-outline">
                          <ShieldCheck
                            size={16}
                            weight="bold"
                            className="text-brand-secondary"
                          />
                          <span>
                            Authorized by{' '}
                            <strong className="text-on-surface font-bold">
                              {record.transferredBy}
                            </strong>
                          </span>
                        </div>

                        {record.reason && (
                          <div className="p-3 rounded-md bg-surface-container-low/60 border border-surface-container text-xs text-on-surface-variant leading-relaxed">
                            <span className="font-bold text-on-peach-container block mb-0.5">
                              Transfer Notes:
                            </span>
                            {record.reason}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                /* Uninterrupted Native Residency Callout if 0 transfers */
                <div className="relative flex items-start gap-4">
                  <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-brand-secondary text-white flex items-center justify-center ring-4 ring-white shadow-xs">
                    <ShieldCheck size={13} weight="bold" />
                  </div>
                  <div className="p-4 rounded-lg bg-success-subtle/60 border border-secondary-container flex-1 flex flex-col gap-1">
                    <span className="text-xs font-bold text-success-text">
                      Unbroken Native Hub Residency
                    </span>
                    <p className="text-xs text-on-surface-variant">
                      This member has remained in continuous, uninterrupted
                      engagement with their primary hub since enrollment. No
                      inter-hub relocations have taken place.
                    </p>
                  </div>
                </div>
              )}

              {/* Base Event: Initial Enrollment */}
              <div className="relative flex items-start gap-4">
                <div className="absolute -left-6 top-1 w-5 h-5 rounded-full bg-brand-secondary text-white flex items-center justify-center ring-4 ring-white shadow-xs">
                  <CheckCircle size={14} weight="fill" />
                </div>
                <div className="p-5 rounded-lg bg-surface-container-low/70 border border-surface-container-highest flex-1 flex flex-col gap-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-xs font-bold text-on-surface">
                      Official Inception & First Enrollment at{' '}
                      {member.transferHistory &&
                      member.transferHistory.length > 0
                        ? townsMap.get(member.transferHistory[0].fromTownId)
                            ?.name || 'Active Hub'
                        : (member.homeTown?.name ?? 'Active Hub')}
                    </span>
                    <span className="text-xs font-semibold text-outline">
                      {member.createdAt
                        ? new Date(member.createdAt).toLocaleDateString('en-GB')
                        : 'Active'}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    Formally registered into the Cameroon Youth Community roll
                    under active coordination and administrative supervision.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. Tab 3: Attendance & Gatherings History */}
      {activeDetailTab === MemberDetailTab.Attendance && (
        <MemberAttendanceHistoryTab member={member} />
      )}

      {/* 7. Tab 4: Account Access & Security */}
      {hasAppAccess && activeDetailTab === MemberDetailTab.Access && (
        <div className="flex flex-col gap-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Account Credentials & Status */}
            <div className="lg:col-span-2 flex flex-col gap-6">
              <div className="bg-white rounded-xl border border-surface-container-highest p-6 shadow-xs flex flex-col gap-5">
                <div className="flex items-center justify-between pb-4 border-b border-surface-container">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center">
                      <Key size={22} weight="duotone" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-on-surface">
                        {t('members:detail.portalCredentialsHeader')}
                      </h3>
                      <p className="text-xs text-outline">
                        {t('members:detail.portalCredentialsDesc')}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-sm text-xs font-bold ${
                      isRevoked
                        ? 'bg-error-container text-error'
                        : hasAppAccess
                          ? 'bg-secondary-container text-success-text'
                          : 'bg-surface-container-low text-outline'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isRevoked
                          ? 'bg-error'
                          : hasAppAccess
                            ? 'bg-brand-secondary'
                            : 'bg-outline'
                      }`}
                    />
                    {isRevoked
                      ? t('members:detail.accessSuspended')
                      : hasAppAccess
                        ? t('members:detail.activeAppAccess')
                        : t('members:detail.offlineOnly')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
                    <span className="text-outline font-medium">
                      {t('members:accessModal.loginIdentifier')}
                    </span>
                    <span className="font-mono font-bold text-on-surface text-sm">
                      {formatCameroonPhone(member.phoneNumber)}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
                    <span className="text-outline font-medium">
                      {t('members:accessModal.registeredEmail')}
                    </span>
                    <span className="font-bold text-on-surface text-sm truncate">
                      {member.email || t('members:detail.noneConfigured')}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
                    <span className="text-outline font-medium">
                      {t('members:detail.assignedRole')}
                    </span>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-bold border ${roleInfo.badgeBg} ${roleInfo.badgeText} ${roleInfo.border}`}
                      >
                        {roleInfo.label}
                      </span>
                      {member.isActivePC && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] font-bold bg-peach-container text-on-peach-container">
                          <Crown size={12} weight="fill" />
                          {t('members:detail.activePc')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-container-highest flex flex-col gap-1">
                    <span className="text-outline font-medium">
                      {t('members:detail.credentialStatus')}
                    </span>
                    <span className="font-bold text-on-surface text-sm">
                      {member.isTemporaryPassword
                        ? t('members:detail.tempPasswordActive')
                        : hasAppAccess
                          ? t('members:detail.permanentPasswordSet')
                          : t('members:detail.noCredentialsIssued')}
                    </span>
                  </div>
                </div>

                {canManageMember && (
                  <div className="flex items-center gap-3 pt-3 border-t border-surface-container">
                    <button
                      type="button"
                      onClick={() => onManageAccess(member)}
                      className="flex-1 py-2.5 px-4 rounded-md bg-primary-container hover:bg-brand-primary-hover text-white text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                    >
                      <Key size={16} />
                      <span>{t('members:detail.manageAccessAction')}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Leadership Role Card */}
              {member.role === 'PC' && (
                <div className="bg-surface rounded-xl border border-peach-container p-6 shadow-xs flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center">
                        <Crown size={22} weight="fill" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-on-surface">
                          {t('members:detail.pcLeadershipHeader')}
                        </h4>
                        <p className="text-xs text-outline">
                          {t('members:detail.pcLeadershipDesc', {
                            name: member.fullName,
                            town: member.homeTown?.name || 'Assigned Town',
                          })}
                        </p>
                      </div>
                    </div>
                    {canManageMember && (
                      <button
                        type="button"
                        onClick={() => setIsChangePcOpen(true)}
                        className="py-2 px-3.5 rounded-md bg-white border border-peach-border-strong text-primary-container hover:bg-on-primary-container text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-2xs"
                      >
                        <ArrowsLeftRight size={15} weight="bold" />
                        <span>{t('members:detail.transferPcLeadership')}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Read Scopes & Permissions Side Column */}
            <div className="flex flex-col gap-6">
              <div className="bg-white rounded-xl border border-surface-container-highest p-5 shadow-xs flex flex-col gap-4">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck size={20} className="text-primary-container" />
                  <h4 className="text-xs font-bold text-on-surface uppercase tracking-wider">
                    {t('members:detail.crossHubScopes')}
                  </h4>
                </div>
                <p className="text-xs text-outline leading-relaxed">
                  {t('members:detail.crossHubScopesDesc')}
                </p>

                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-surface-container">
                  {member.account?.allowedReadTownIds &&
                  member.account.allowedReadTownIds.length > 0 ? (
                    member.account.allowedReadTownIds.map((id) => {
                      const town = towns.find((t) => t.id === id);
                      return (
                        <span
                          key={id}
                          className="px-2.5 py-1 rounded-sm text-[11px] font-bold bg-surface-container-low text-on-surface-variant border border-surface-container-highest"
                        >
                          {town?.name || id}
                        </span>
                      );
                    })
                  ) : (
                    <span className="text-xs text-outline italic">
                      {t('members:detail.homeHubOnly', {
                        name: member.homeTown?.name || 'Local',
                      })}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Town Modal */}
      <TransferTownModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        member={member}
      />

      {/* Change Town PC Modal */}
      <ChangeTownPcModal
        isOpen={isChangePcOpen}
        onClose={() => setIsChangePcOpen(false)}
        targetTownId={member.homeTownId}
        targetOutgoingPc={member}
      />
    </div>
  );
};
