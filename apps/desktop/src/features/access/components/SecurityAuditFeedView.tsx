import { useTranslation } from '@jrs/client-core';
import type { IUser } from '@jrs/shared';
import {
  CheckCircle,
  ClockCounterClockwise,
  Globe,
  LockKey,
  Prohibit,
} from '@phosphor-icons/react';
import type React from 'react';
import { useMemo } from 'react';
import emptyAccessSvg from '../../../assets/illustrations/empty-access.svg';
import { EmptyState, UserAvatar } from '../../../components';
import { Button } from '../../../components/Button';
import { formatDate } from '../../../shared/dates';

interface SecurityAuditFeedViewProps {
  members: IUser[];
  onOpenManageAccess: (member: IUser) => void;
}

interface AuditEvent {
  id: string;
  member: IUser;
  type: 'INVITE_SENT' | 'PASSWORD_SET' | 'TEMP_PASSWORD' | 'SUSPENDED';
  timestamp: string;
  title: string;
  description: string;
  icon: React.ElementType;
  iconColor: string;
  badgeBg: string;
}

// fallow-ignore-next-line unused-export
export const SecurityAuditFeedView: React.FC<SecurityAuditFeedViewProps> = ({
  members,
  onOpenManageAccess,
}) => {
  const { t } = useTranslation(['access', 'common']);

  // Derive audit timeline from member account records
  const events: AuditEvent[] = useMemo(() => {
    const list: AuditEvent[] = [];

    for (const m of members) {
      if (m.account?.hasAppAccess) {
        if (m.account.isAccessRevoked) {
          list.push({
            id: `revoked-${m.id}`,
            member: m,
            type: 'SUSPENDED',
            timestamp: m.updatedAt || 'Recent',
            title: t(
              'access:auditFeed.revokedTitle',
              'Portal Access Suspended',
            ),
            description: t('access:auditFeed.revokedDesc', {
              name: m.fullName,
              defaultValue: `Security access temporarily revoked for ${m.fullName}. Account cannot authenticate on mobile or desktop clients.`,
            }),
            icon: Prohibit,
            iconColor: 'text-error',
            badgeBg: 'bg-error-container border-peach-border',
          });
        } else if (m.isTemporaryPassword) {
          list.push({
            id: `temp-${m.id}`,
            member: m,
            type: 'TEMP_PASSWORD',
            timestamp: m.account.invitedAt || m.updatedAt || 'Recent',
            title: t(
              'access:auditFeed.tempPasswordTitle',
              'Temporary Password Issued',
            ),
            description: t('access:auditFeed.tempPasswordDesc', {
              name: m.fullName,
              defaultValue: `Single-use temporary credentials dispatched for ${m.fullName}. Setup countdown active (valid for 48 hours).`,
            }),
            icon: LockKey,
            iconColor: 'text-[#b78103]',
            badgeBg: 'bg-warning-subtle border-warning-border',
          });
        } else {
          list.push({
            id: `active-${m.id}`,
            member: m,
            type: 'PASSWORD_SET',
            timestamp: m.updatedAt || 'Recent',
            title: t(
              'access:auditFeed.passwordSetTitle',
              'Permanent Password Configured',
            ),
            description: t('access:auditFeed.passwordSetDesc', {
              name: m.fullName,
              defaultValue: `${m.fullName} completed the first-time setup phase and initialized a permanent password. Account is active in good standing.`,
            }),
            icon: CheckCircle,
            iconColor: 'text-success-text',
            badgeBg: 'bg-secondary-container border-success-border',
          });
        }

        if (
          m.account.allowedReadTownIds &&
          m.account.allowedReadTownIds.length > 0
        ) {
          list.push({
            id: `scope-${m.id}`,
            member: m,
            type: 'INVITE_SENT',
            timestamp: m.updatedAt || 'Recent',
            title: t(
              'access:auditFeed.scopeTitle',
              'Cross-Town Read Scope Assigned',
            ),
            description: t('access:auditFeed.scopeDesc', {
              count: m.account.allowedReadTownIds.length,
              name: m.fullName,
              defaultValue: `${m.account.allowedReadTownIds.length} external community hubs granted to ${m.fullName} for read-only roster auditing.`,
            }),
            icon: Globe,
            iconColor: 'text-primary-container',
            badgeBg: 'bg-on-primary-container border-peach-container',
          });
        }
      }
    }

    return list;
  }, [members, t]);

  return (
    <div className="bg-white rounded-xl border border-surface-container-highest p-6 shadow-xs flex flex-col gap-6">
      <div className="flex items-center justify-between pb-4 border-b border-surface-container-highest">
        <div>
          <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
            <ClockCounterClockwise
              size={18}
              className="text-primary-container"
            />
            <span>
              {t(
                'access:auditFeed.title',
                'Security & Credential Activity Stream',
              )}
            </span>
          </h3>
          <p className="text-xs text-outline mt-0.5">
            {t(
              'access:auditFeed.subtitle',
              'Audit feed of portal onboarding, password lifecycle, and access status events',
            )}
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-surface-container-low text-on-surface-variant border border-surface-container-highest">
          {t('access:auditFeed.entriesCount', { count: events.length })}
        </span>
      </div>

      {events.length === 0 ? (
        <EmptyState
          imageSrc={emptyAccessSvg}
          imageSize="sm"
          title={t(
            'access:auditFeed.noEntriesTitle',
            'No security logs recorded',
          )}
          description={t(
            'access:auditFeed.noEntries',
            'No security or credential logs recorded for members in the active scope.',
          )}
        />
      ) : (
        <div className="relative pl-6 space-y-6 before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-surface-container">
          {events.map((ev) => {
            const Icon = ev.icon;
            return (
              <div key={ev.id} className="relative flex items-start gap-4">
                <div
                  className={`w-7 h-7 rounded-md border flex items-center justify-center shrink-0 z-10 ${ev.badgeBg} ${ev.iconColor}`}
                >
                  <Icon size={14} weight="bold" />
                </div>

                <div className="flex-1 bg-surface-container-low rounded-md p-4 border border-surface-container-highest shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <UserAvatar
                      avatarUrl={ev.member.avatarUrl}
                      name={ev.member.fullName}
                      size="sm"
                    />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-on-surface">
                          {ev.title}
                        </span>
                        <span className="text-[11px] text-outline">
                          • {ev.member.fullName} (
                          {ev.member.homeTown?.code ?? 'HUB'})
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
                        {ev.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                    <span className="text-[11px] font-mono text-outline">
                      {ev.timestamp.includes('T')
                        ? formatDate(ev.timestamp)
                        : ev.timestamp}
                    </span>
                    <Button
                      variant="custom"
                      type="button"
                      onClick={() => onOpenManageAccess(ev.member)}
                      className="px-2.5 py-1 rounded-md bg-white border border-surface-container-highest text-[11px] font-bold text-on-surface-variant hover:bg-surface-container cursor-pointer"
                    >
                      {t('access:auditFeed.manage', 'Manage')}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
