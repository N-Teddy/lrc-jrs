import {
  toast,
  useAttendanceQuery,
  useAuth,
  useLockAttendanceMutation,
  useMembersQuery,
  useRecordAttendanceMutation,
  useTownContext,
  useTranslation,
  useUnlockAttendanceMutation,
} from '@jrs/client-core';
import {
  ActivityStatus,
  AttendanceStatus,
  AttendeeType,
  type IActivity,
  type IGuestInfo,
  type IRecordAttendanceItemDto,
  type IUser,
} from '@jrs/shared';
import {
  ArrowLeft,
  Buildings,
  CalendarBlank,
  Check,
  Clock,
  FloppyDisk,
  Lock,
  LockOpen,
  MagnifyingGlass,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  Trash,
  UserCheck,
  Users,
  X,
  XCircle,
} from '@phosphor-icons/react';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { UserAvatar } from '../../../components';
import {
  formatCameroonPhone,
  formatCameroonPhoneInput,
} from '../../../shared/formatting';
import {
  formatActivityDateRange,
  getActivityTypeConfig,
  isActivityStarted,
} from '../utils/activity-ui.utils';

interface ActivityAttendanceRosterProps {
  activity: IActivity;
  onBack?: () => void;
  isPrivileged?: boolean;
  embedded?: boolean;
}

interface MemberAttendanceState {
  member: IUser;
  status: AttendanceStatus;
  checkInTime?: string;
}

interface GuestAttendanceState {
  id: string;
  guestInfo: IGuestInfo;
  status: AttendanceStatus;
  checkInTime?: string;
}

function computeRosterSnapshot(
  membersMap: Map<string, MemberAttendanceState>,
  guestsList: GuestAttendanceState[],
): string {
  const memberPart = Array.from(membersMap.entries())
    .map(([id, rec]) => `${id}:${rec.status}`)
    .sort()
    .join(';');
  const guestPart = guestsList
    .map((g) => `${g.id || g.guestInfo?.fullName}:${g.status}`)
    .sort()
    .join(';');
  return `${memberPart}|${guestPart}`;
}

export const ActivityAttendanceRoster: React.FC<
  ActivityAttendanceRosterProps
> = ({ activity, onBack, embedded = false }) => {
  const { t, i18n } = useTranslation(['attendance', 'towns', 'common']);
  const isFrench = i18n.language?.startsWith('fr');
  const { canWrite, activeTownId } = useTownContext();
  const { user } = useAuth();
  const isCurrentUserAp = user?.role === 'AP';
  const isHostTown =
    !activeTownId || activeTownId === (activity.hostTownId || activity.townId);
  const canManageAttendance = isCurrentUserAp || (canWrite && isHostTown);
  const isPrivileged = canManageAttendance;

  // Active sub-tab: 'members' | 'guests'
  const [activeTab, setActiveTab] = useState<'members' | 'guests'>('members');
  const [memberSearch, setMemberSearch] = useState('');

  // Queries
  const { data: attendanceData, isLoading: isAttendanceLoading } =
    useAttendanceQuery(activity.id);

  // Status & timing guards
  const isCancelled = activity.status === ActivityStatus.CANCELLED;
  const isScheduled = activity.status === ActivityStatus.SCHEDULED;
  const actuallyStarted = isActivityStarted(activity.startDate);
  const [simulatedUnlocked, setSimulatedUnlocked] = useState(false);
  const isUnlocked = actuallyStarted || simulatedUnlocked;

  // Lock status
  const isAttendanceLocked = Boolean(
    activity.isAttendanceLocked || attendanceData?.isLocked,
  );
  const isEditable =
    !isCancelled &&
    canManageAttendance &&
    isUnlocked &&
    (!isAttendanceLocked || isCurrentUserAp);

  const lockMutation = useLockAttendanceMutation();
  const unlockMutation = useUnlockAttendanceMutation();

  const [isLockModalOpen, setIsLockModalOpen] = useState(false);
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [lockReason, setLockReason] = useState('');
  const [unlockReason, setUnlockReason] = useState('');

  const handleConfirmLock = async () => {
    try {
      await lockMutation.mutateAsync({
        activityId: activity.id,
        reason: lockReason.trim() || 'Roll call finalized',
      });
      setIsLockModalOpen(false);
      setLockReason('');
    } catch {
      // HttpService displays the localized API error.
    }
  };

  const handleConfirmUnlock = async () => {
    if (!unlockReason.trim()) return;
    try {
      await unlockMutation.mutateAsync({
        activityId: activity.id,
        reason: unlockReason.trim(),
      });
      setIsUnlockModalOpen(false);
      setLockReason('');
    } catch {
      // HttpService displays the localized API error.
    }
  };

  // Modals
  const [isAddGuestModalOpen, setIsAddGuestModalOpen] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestNotes, setGuestNotes] = useState('');

  // 1. Inter-town or local town hub members (default roster)
  const isInterTown = (activity.includedTownIds?.length ?? 0) > 0;
  const rosterTownIds = isInterTown
    ? [activity.townId, ...(activity.includedTownIds || [])]
        .filter(Boolean)
        .join(',')
    : undefined;

  const { data: membersData, isLoading: isMembersLoading } = useMembersQuery(
    isInterTown
      ? { townIds: rosterTownIds, limit: 300 }
      : { townId: activity.townId, limit: 150 },
  );

  // 2. Global search across all regions when searching
  const isSearching = Boolean(memberSearch.trim());
  const { data: globalSearchResults, isLoading: isSearchingGlobal } =
    useMembersQuery(
      isSearching
        ? {
            search: memberSearch.trim(),
            townId: 'all',
            limit: 50,
          }
        : undefined,
    );

  const recordAttendanceMutation = useRecordAttendanceMutation();

  // Local state for tracking member selections
  const [memberRecords, setMemberRecords] = useState<
    Map<string, MemberAttendanceState>
  >(new Map());

  // Local state for guests
  const [guestRecords, setGuestRecords] = useState<GuestAttendanceState[]>([]);
  const [initialSnapshot, setInitialSnapshot] = useState<string>('');

  // Synchronize initial attendance data and member roster
  useEffect(() => {
    if (!membersData?.items) return;

    const newMap = new Map<string, MemberAttendanceState>();

    // 1. Populate all town members with default status ABSENT
    for (const member of membersData.items) {
      newMap.set(member.id, {
        member,
        status: AttendanceStatus.ABSENT,
      });
    }

    const newGuests: GuestAttendanceState[] = [];

    // 2. If existing attendance doc attendees exist, merge them
    if (attendanceData?.attendees && attendanceData.attendees.length > 0) {
      for (const att of attendanceData.attendees) {
        if (att.attendeeType === AttendeeType.MEMBER && att.memberId) {
          const effectiveStatus =
            att.status === AttendanceStatus.PRESENT
              ? AttendanceStatus.PRESENT
              : AttendanceStatus.ABSENT;

          const existing = newMap.get(att.memberId);
          if (existing) {
            existing.status = effectiveStatus;
            existing.checkInTime = att.checkInTime;
          } else if (att.member) {
            // member from another town or unlisted
            newMap.set(att.memberId, {
              member: att.member as any,
              status: effectiveStatus,
              checkInTime: att.checkInTime,
            });
          }
        } else if (att.attendeeType === AttendeeType.GUEST && att.guestInfo) {
          newGuests.push({
            id: att.id || Math.random().toString(),
            guestInfo: att.guestInfo,
            status:
              att.status === AttendanceStatus.PRESENT
                ? AttendanceStatus.PRESENT
                : AttendanceStatus.ABSENT,
            checkInTime: att.checkInTime,
          });
        }
      }
    }

    setMemberRecords(newMap);
    setGuestRecords(newGuests);
    setInitialSnapshot(computeRosterSnapshot(newMap, newGuests));
  }, [membersData, attendanceData]);

  const currentSnapshot = useMemo(
    () => computeRosterSnapshot(memberRecords, guestRecords),
    [memberRecords, guestRecords],
  );
  const isDirty = initialSnapshot !== '' && currentSnapshot !== initialSnapshot;

  // Turnout KPI calculations
  const totalTownMembers = membersData?.total ?? memberRecords.size;
  const membersList = useMemo(
    () => Array.from(memberRecords.values()),
    [memberRecords],
  );

  const membersPresentCount = useMemo(
    () =>
      membersList.filter((m) => m.status === AttendanceStatus.PRESENT).length,
    [membersList],
  );

  const guestsPresentCount = useMemo(() => guestRecords.length, [guestRecords]);

  const totalPresentCount = membersPresentCount + guestsPresentCount;
  const turnoutRate =
    totalTownMembers > 0
      ? Math.round((membersPresentCount / totalTownMembers) * 100)
      : 0;

  // Filtered members list: incorporates local roster matches and cross-region search results
  const filteredMembers = useMemo(() => {
    // When attendance is locked, only display saved attendee records who were present
    let list = membersList;
    if (isAttendanceLocked) {
      list = list.filter((m) => m.status === AttendanceStatus.PRESENT);
    }

    if (!isSearching) return list;

    const query = memberSearch.toLowerCase().trim();
    // 1. Members already registered in this roster that match query
    const existingMatches = list.filter(
      (m) =>
        m.member.fullName?.toLowerCase().includes(query) ||
        m.member.phoneNumber?.includes(query) ||
        m.member.role?.toLowerCase().includes(query) ||
        m.member.homeTown?.name?.toLowerCase().includes(query),
    );

    if (isAttendanceLocked) {
      return existingMatches;
    }

    const existingIds = new Set(list.map((m) => m.member.id));

    // 2. Members from other regions/towns returned by the global search
    const crossRegionMatches: MemberAttendanceState[] = [];
    if (globalSearchResults?.items) {
      for (const user of globalSearchResults.items) {
        if (!existingIds.has(user.id)) {
          crossRegionMatches.push({
            member: user,
            status: AttendanceStatus.ABSENT,
          });
        }
      }
    }

    return [...existingMatches, ...crossRegionMatches];
  }, [
    membersList,
    isSearching,
    memberSearch,
    globalSearchResults,
    isAttendanceLocked,
  ]);

  const displayedGuests = useMemo(() => {
    return guestRecords;
  }, [guestRecords]);

  // Handlers for Member Status changes (strictly binary: Present vs Absent)
  const handleSetMemberStatus = (
    memberId: string,
    status: AttendanceStatus,
    fallbackMember?: IUser,
  ) => {
    setMemberRecords((prev) => {
      const next = new Map(prev);
      const cur = next.get(memberId);
      if (cur) {
        next.set(memberId, {
          ...cur,
          status,
          checkInTime:
            status === AttendanceStatus.PRESENT
              ? cur.checkInTime || new Date().toISOString()
              : undefined,
        });
      } else if (fallbackMember) {
        // Cross-region member added dynamically
        next.set(memberId, {
          member: fallbackMember,
          status,
          checkInTime:
            status === AttendanceStatus.PRESENT
              ? new Date().toISOString()
              : undefined,
        });
      }
      return next;
    });
  };

  const handleToggleMember = (
    member: IUser,
    currentStatus: AttendanceStatus,
  ) => {
    const nextStatus =
      currentStatus === AttendanceStatus.PRESENT
        ? AttendanceStatus.ABSENT
        : AttendanceStatus.PRESENT;
    handleSetMemberStatus(member.id, nextStatus, member);
  };

  const handleMarkAllPresent = () => {
    const nowIso = new Date().toISOString();
    setMemberRecords((prev) => {
      const next = new Map(prev);
      for (const [id, rec] of next.entries()) {
        next.set(id, {
          ...rec,
          status: AttendanceStatus.PRESENT,
          checkInTime: rec.checkInTime || nowIso,
        });
      }
      return next;
    });
  };

  const handleClearAll = () => {
    setMemberRecords((prev) => {
      const next = new Map(prev);
      for (const [id, rec] of next.entries()) {
        next.set(id, {
          ...rec,
          status: AttendanceStatus.ABSENT,
          checkInTime: undefined,
        });
      }
      return next;
    });
  };

  // Guest Handlers
  const handleGuestPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Strictly restrict to digits only and maximum of 9 numbers
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 9);
    setGuestPhone(formatCameroonPhoneInput(digitsOnly));
  };

  const handleAddGuest = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = guestName.trim();
    if (!trimmedName) return;

    const isDuplicate = guestRecords.some(
      (g) =>
        g.guestInfo?.fullName?.trim().toLowerCase() ===
        trimmedName.toLowerCase(),
    );
    if (isDuplicate) {
      toast.error(
        t(
          'attendance:duplicateGuestError',
          'A guest with this name has already been registered for this activity.',
        ),
      );
      return;
    }

    const digitsOnly = guestPhone.replace(/\D/g, '');
    if (digitsOnly.length > 9) {
      toast.error(
        isFrench
          ? 'Le numéro de téléphone ne doit pas dépasser 9 chiffres.'
          : 'Phone number must not have more than 9 numbers.',
      );
      return;
    }

    const formattedPhoneNumber = digitsOnly ? `+237${digitsOnly}` : undefined;

    setGuestRecords((prev) => [
      ...prev,
      {
        id: Math.random().toString(),
        guestInfo: {
          fullName: guestName.trim(),
          phoneNumber: formattedPhoneNumber,
          notes: guestNotes.trim() || undefined,
        },
        status: AttendanceStatus.PRESENT,
        checkInTime: new Date().toISOString(),
      },
    ]);

    setGuestName('');
    setGuestPhone('');
    setGuestNotes('');
    setIsAddGuestModalOpen(false);
  };

  const handleRemoveGuest = (id: string) => {
    setGuestRecords((prev) => prev.filter((g) => g.id !== id));
  };

  // Submit attendance to backend
  const handleSaveAttendance = async () => {
    const attendeesPayload: IRecordAttendanceItemDto[] = [];

    // Members (strictly PRESENT or ABSENT)
    for (const [_, rec] of memberRecords.entries()) {
      attendeesPayload.push({
        attendeeType: AttendeeType.MEMBER,
        memberId: rec.member.id,
        status:
          rec.status === AttendanceStatus.PRESENT
            ? AttendanceStatus.PRESENT
            : AttendanceStatus.ABSENT,
        checkInTime:
          rec.status === AttendanceStatus.PRESENT ? rec.checkInTime : undefined,
      });
    }

    // Guests (invited attendees are recorded as present)
    for (const g of guestRecords) {
      attendeesPayload.push({
        attendeeType: AttendeeType.GUEST,
        guestInfo: g.guestInfo,
        status: AttendanceStatus.PRESENT,
        checkInTime: g.checkInTime || new Date().toISOString(),
      });
    }

    try {
      await recordAttendanceMutation.mutateAsync({
        activityId: activity.id,
        dto: {
          activityId: activity.id,
          attendees: attendeesPayload,
        },
      });
      setInitialSnapshot(currentSnapshot);
    } catch {
      // HttpService displays the localized API error.
    }
  };

  const typeConfig = getActivityTypeConfig(activity.activityType);
  const dateInfo = formatActivityDateRange(
    activity.startDate,
    activity.endDate,
  );

  return (
    <div
      className={`flex flex-col gap-6 ${embedded ? 'w-full' : 'max-w-7xl mx-auto w-full'} animate-in fade-in duration-200`}
    >
      {/* 1. Back Navigation & Action Bar */}
      <div
        className={`flex items-center ${embedded ? 'justify-end' : 'justify-between'} gap-4`}
      >
        {!embedded && onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs font-bold text-outline hover:text-primary-container transition-colors cursor-pointer group"
          >
            <ArrowLeft
              size={16}
              weight="bold"
              className="group-hover:-translate-x-1 transition-transform"
            />
            <span>{t('attendance:backToActivities')}</span>
          </button>
        )}

        <div className="flex items-center gap-2.5">
          {!canWrite ? (
            <span className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-surface-container-highest text-xs font-bold text-outline flex items-center gap-1.5">
              <Lock size={14} weight="bold" />
              Read-Only Hub
            </span>
          ) : (
            <>
              {/* Timing Guard Demo Simulation Toggle */}
              {!actuallyStarted && (
                <button
                  type="button"
                  onClick={() => setSimulatedUnlocked(!simulatedUnlocked)}
                  className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-surface-container-highest text-xs font-semibold text-on-surface-variant hover:text-on-surface flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Toggle locked simulation for testing"
                >
                  {simulatedUnlocked ? (
                    <LockOpen
                      size={14}
                      weight="bold"
                      className="text-brand-secondary"
                    />
                  ) : (
                    <Lock
                      size={14}
                      weight="bold"
                      className="text-primary-container"
                    />
                  )}
                  <span>
                    {simulatedUnlocked
                      ? 'Simulating: Unlocked'
                      : 'Simulate Unlock'}
                  </span>
                </button>
              )}

              {/* Lock / Unlock Attendance Button */}
              {!isCancelled &&
                (isAttendanceLocked
                  ? isCurrentUserAp && (
                      <button
                        type="button"
                        onClick={() => setIsUnlockModalOpen(true)}
                        disabled={unlockMutation.isPending}
                        className="px-3.5 py-2 rounded-lg bg-white border border-warning-border text-on-peach-container hover:bg-[#fffbf0] font-bold text-xs shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <LockOpen size={15} weight="bold" />
                        <span>Unlock (AP Override)</span>
                      </button>
                    )
                  : !isScheduled &&
                    isUnlocked &&
                    isPrivileged && (
                      <button
                        type="button"
                        onClick={() => setIsLockModalOpen(true)}
                        disabled={lockMutation.isPending}
                        className="px-3.5 py-2 rounded-lg bg-success-text hover:bg-[#233f2c] text-white font-bold text-xs shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Lock size={15} weight="bold" />
                        <span>Finalize & Lock</span>
                      </button>
                    ))}

              {/* Primary Save Attendance Button: Hidden when locked or cancelled */}
              {!isAttendanceLocked && !isCancelled && (
                <button
                  type="button"
                  onClick={handleSaveAttendance}
                  disabled={
                    !isEditable ||
                    recordAttendanceMutation.isPending ||
                    !isDirty
                  }
                  title={!isDirty ? 'No changes detected' : undefined}
                  className="px-4 py-2 rounded-lg bg-primary-container hover:bg-brand-primary-hover text-white font-bold text-xs shadow-xs transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {recordAttendanceMutation.isPending ? (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    <FloppyDisk size={16} weight="bold" />
                  )}
                  <span>{t('attendance:markAttendance')}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Read-only Participating Town Notice */}
      {!canManageAttendance && (
        <div className="p-3.5 bg-brand-secondary-subtle border border-secondary-container rounded-xl text-success-text flex items-center gap-2.5 text-xs">
          <Buildings
            size={18}
            weight="duotone"
            className="text-brand-secondary shrink-0"
          />
          <span>
            {isFrench
              ? `Activité inter-villes hébergée par ${activity.hostTown?.name || activity.town?.name || 'la ville hôte'}. La saisie et le verrouillage des présences sont réservés à la Personne Contact (PC) hôte ou à un AP.`
              : `Inter-town activity hosted by ${activity.hostTown?.name || activity.town?.name || 'host town'}. Attendance marking and finalization are reserved for the host Contact Person (PC) or an AP.`}
          </span>
        </div>
      )}

      {/* 2. Activity Summary Banner Card */}
      <div className="bg-white rounded-xl border border-surface-container-highest shadow-xs p-6 flex flex-col gap-5">
        {!embedded && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-surface-container-highest">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${typeConfig.badgeBg} ${typeConfig.badgeText} ${typeConfig.badgeBorder}`}
                >
                  <span>{typeConfig.label}</span>
                </span>

                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container-low border border-surface-container-highest text-xs font-medium text-on-surface-variant">
                  <MapPin
                    size={13}
                    weight="fill"
                    className="text-brand-secondary"
                  />
                  <span>
                    {activity.town?.name || 'Local'} Hub (
                    {activity.town?.code || 'HUB'})
                  </span>
                </span>

                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container-low border border-surface-container-highest text-xs font-medium text-on-surface-variant">
                  <CalendarBlank
                    size={13}
                    weight="bold"
                    className="text-primary-container"
                  />
                  <span>
                    {dateInfo.dateRange} · {dateInfo.timeRange}
                  </span>
                </span>

                {activity.status === ActivityStatus.IN_PROGRESS && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-secondary-subtle border border-secondary-container text-xs font-bold text-brand-secondary">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-secondary animate-ping" />
                    <span>Live Session</span>
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-extrabold text-on-surface tracking-tight">
                {activity.title}
              </h1>

              {activity.notes && (
                <p className="text-xs text-on-surface-variant leading-relaxed max-w-3xl">
                  {activity.notes}
                </p>
              )}
            </div>

            <div className="flex flex-col items-start lg:items-end gap-1 text-xs text-outline shrink-0">
              <span className="font-mono text-[11px]">
                Hub:{' '}
                <strong className="text-on-surface">
                  {activity.town?.name || 'Local'}
                </strong>
              </span>
              <span className="font-mono text-[10px]">
                ID: #{activity.id.slice(-8).toUpperCase()}
              </span>
            </div>
          </div>
        )}

        {/* 3. Live Turnout Counter Strip (Strictly 4 KPIs, No Excused) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          {/* KPI 1: Total Present */}
          <div className="bg-surface-container-low rounded-xl p-3.5 border border-surface-container-highest flex flex-col justify-between">
            <div className="flex items-center justify-between text-outline">
              <span className="text-[11px] font-bold uppercase tracking-wider">
                {t('attendance:metrics.totalPresent')}
              </span>
              <UserCheck
                size={18}
                weight="duotone"
                className="text-primary-container"
              />
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-2xl font-extrabold text-on-surface leading-none">
                {totalPresentCount}
              </span>
              <span className="text-xs text-brand-secondary font-semibold">
                / {totalTownMembers} Target
              </span>
            </div>
          </div>

          {/* KPI 2: Members Present */}
          <div className="bg-surface-container-low rounded-xl p-3.5 border border-surface-container-highest flex flex-col justify-between">
            <div className="flex items-center justify-between text-outline">
              <span className="text-[11px] font-bold uppercase tracking-wider">
                {t('attendance:metrics.membersPresent')}
              </span>
              <Users
                size={18}
                weight="duotone"
                className="text-brand-secondary"
              />
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-2xl font-extrabold text-on-surface leading-none">
                {membersPresentCount}
              </span>
              <span className="text-xs text-outline">
                of {totalTownMembers} Town
              </span>
            </div>
          </div>

          {/* KPI 3: Guests Present */}
          <div className="bg-surface-container-low rounded-xl p-3.5 border border-surface-container-highest flex flex-col justify-between">
            <div className="flex items-center justify-between text-outline">
              <span className="text-[11px] font-bold uppercase tracking-wider">
                {t('attendance:metrics.guestsPresent')}
              </span>
              <Users
                size={18}
                weight="duotone"
                className="text-primary-container"
              />
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-2xl font-extrabold text-on-surface leading-none">
                {guestsPresentCount}
              </span>
              <span className="text-xs text-brand-secondary font-semibold">
                Walk-ins
              </span>
            </div>
          </div>

          {/* KPI 4: Turnout Rate */}
          <div className="bg-surface-container-low rounded-xl p-3.5 border border-surface-container-highest flex flex-col justify-between">
            <div className="flex items-center justify-between text-outline">
              <span className="text-[11px] font-bold uppercase tracking-wider">
                {t('attendance:metrics.rate')}
              </span>
              <ShieldCheck
                size={18}
                weight="duotone"
                className="text-brand-secondary"
              />
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-2xl font-extrabold text-primary-container leading-none">
                {turnoutRate}%
              </span>
              <span className="text-xs text-brand-secondary font-semibold">
                Active
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Cancelled Activity Notice */}
      {isCancelled && (
        <div className="bg-error-container/40 border border-peach-border rounded-xl p-4 flex items-start gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-lg bg-error-container text-error flex items-center justify-center shrink-0">
            <XCircle size={22} weight="fill" />
          </div>
          <div className="flex flex-col gap-0.5">
            <h3 className="font-bold text-xs text-error">
              {t(
                'activities:detail.cancelledNoticeTitle',
                'Activity Cancelled',
              )}
            </h3>
            <p className="text-xs text-on-surface-variant">
              {t(
                'activities:detail.cancelledAttendanceNotice',
                'This activity has been cancelled. Attendance records cannot be taken, saved, or finalized.',
              )}
            </p>
          </div>
        </div>
      )}

      {/* 4. Timing Guard Lock Notice */}
      {!isCancelled && !isUnlocked && (
        <div className="bg-surface-container-low border border-peach-container rounded-xl p-4 flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-lg bg-peach-container/60 border border-peach-border-strong flex items-center justify-center text-on-peach-container shrink-0">
            <Lock size={20} weight="bold" />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="font-bold text-xs text-on-peach-container">
              {t('attendance:notStartedTitle')}
            </h3>
            <p className="text-xs text-on-surface-variant">
              {t('attendance:notStartedDesc', {
                date: new Date(activity.startDate).toLocaleString(),
              })}
            </p>
          </div>
        </div>
      )}

      {/* Attendance Finalized & Locked Notice */}
      {isAttendanceLocked && (
        <div className="max-w-2xl bg-[#fffbf2] border border-[#fde8bb] rounded-xl p-4 flex items-center justify-between gap-4 flex-wrap shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-warning-border text-on-peach-container flex items-center justify-center shrink-0">
              <Lock size={20} weight="bold" />
            </div>
            <div className="flex flex-col gap-0.5">
              <h3 className="font-bold text-xs text-on-peach-container">
                Attendance Finalized & Sealed
              </h3>
              <p className="text-xs text-on-surface-variant">
                {activity.attendanceLockedByName
                  ? `Finalized by ${activity.attendanceLockedByName}. Modifying attendance is locked to preserve records.`
                  : 'Attendance has been officially locked and cannot be edited.'}
              </p>
            </div>
          </div>
          {isCurrentUserAp && (
            <button
              type="button"
              onClick={() => setIsUnlockModalOpen(true)}
              disabled={unlockMutation.isPending}
              className="px-3.5 py-1.5 rounded-md bg-white border border-warning-border text-xs font-bold text-on-peach-container hover:bg-[#fffbf0] transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <LockOpen size={14} weight="bold" />
              <span>Unlock (AP Override)</span>
            </button>
          )}
        </div>
      )}

      {/* 5. Attendance Roster Section */}
      <div className="flex flex-col gap-4">
        {/* Centralized Cohesive Tab Bar */}
        <div className="flex justify-center">
          <div className="inline-flex items-center p-1.5 bg-surface-container-low rounded-xl border border-surface-container-highest shadow-xs gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('members')}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'members'
                  ? 'bg-white text-primary-container shadow-xs border border-surface-container-highest'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-white/50 border border-transparent'
              }`}
            >
              <Users
                size={16}
                weight={activeTab === 'members' ? 'bold' : 'regular'}
              />
              <span>{t('attendance:tabs.members')}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'members'
                    ? 'bg-on-primary-container text-primary-container'
                    : 'bg-surface-container-highest text-on-surface-variant'
                }`}
              >
                {filteredMembers.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('guests')}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'guests'
                  ? 'bg-white text-primary-container shadow-xs border border-surface-container-highest'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-white/50 border border-transparent'
              }`}
            >
              <UserCheck
                size={16}
                weight={activeTab === 'guests' ? 'bold' : 'regular'}
              />
              <span>{t('attendance:tabs.guests')}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'guests'
                    ? 'bg-on-primary-container text-primary-container'
                    : 'bg-surface-container-highest text-on-surface-variant'
                }`}
              >
                {displayedGuests.length}
              </span>
            </button>
          </div>
        </div>

        {/* Tab Actions Toolbar & Content Container */}
        <div className="bg-white rounded-sm border border-surface-container-highest shadow-xs overflow-hidden flex flex-col">
          <div className="p-4 bg-surface-container-low flex flex-wrap items-center justify-between gap-3">
            {activeTab === 'members' ? (
              <div className="flex flex-wrap items-center gap-2.5 w-full justify-between">
                <div className="relative min-w-[260px] flex-1 max-w-md">
                  <MagnifyingGlass
                    size={16}
                    weight="bold"
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-outline"
                  />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Search by name, phone, or region across all hubs..."
                    className="h-10 w-full pl-9 pr-3.5 bg-white rounded-lg text-xs text-on-surface outline-none border border-surface-container-highest focus:border-primary-container"
                  />
                  {isSearchingGlobal && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary-container border-t-transparent" />
                    </div>
                  )}
                </div>

                {canWrite && !isAttendanceLocked && !isCancelled && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleMarkAllPresent}
                      disabled={!isUnlocked}
                      className="h-10 px-3.5 rounded-lg bg-white border border-surface-container-highest text-xs font-bold text-brand-secondary hover:bg-brand-secondary-subtle transition-colors cursor-pointer shrink-0 disabled:opacity-40"
                    >
                      {t('attendance:markAllPresent', {
                        defaultValue: isFrench
                          ? 'Tous présents'
                          : 'Mark All Present',
                      })}
                    </button>

                    <button
                      type="button"
                      onClick={handleClearAll}
                      disabled={!isUnlocked}
                      className="h-10 px-3.5 rounded-lg bg-white border border-surface-container-highest text-xs font-bold text-outline hover:bg-surface-container transition-colors cursor-pointer shrink-0 disabled:opacity-40"
                    >
                      {t('attendance:clearAll', {
                        defaultValue: isFrench ? 'Tout effacer' : 'Clear All',
                      })}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-semibold text-outline">
                  {displayedGuests.length === 1
                    ? isFrench
                      ? '1 invité enregistré'
                      : '1 guest recorded'
                    : isFrench
                      ? `${displayedGuests.length} invités enregistrés`
                      : `${displayedGuests.length} guests recorded`}
                </span>
                {canWrite && !isAttendanceLocked && !isCancelled && (
                  <button
                    type="button"
                    onClick={() => setIsAddGuestModalOpen(true)}
                    disabled={!isUnlocked}
                    className="h-10 px-4 rounded-lg bg-primary-container text-white font-bold text-xs shadow-xs hover:bg-brand-primary-hover transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <Plus size={16} weight="bold" />
                    <span>{t('attendance:guest.addGuest')}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Members Roster Tab View: Compact Rectangular Cards (Strictly 4 per row) */}
          {activeTab === 'members' && (
            <div className="p-4">
              {isMembersLoading || isAttendanceLoading ? (
                <div className="p-12 text-center text-xs text-outline animate-pulse">
                  Loading member roster...
                </div>
              ) : filteredMembers.length === 0 ? (
                <div className="p-12 text-center text-xs text-outline">
                  No members found matching your search.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4 gap-3.5">
                  {filteredMembers.map(({ member, status, checkInTime }) => {
                    const isPresent = status === AttendanceStatus.PRESENT;
                    const hostTownId = activity.hostTownId || activity.townId;
                    const participatingTownIds = activity.includedTownIds || [];
                    const memberHomeTownId =
                      member.homeTownId ||
                      (member.homeTown as any)?._id ||
                      (member.homeTown as any)?.id;
                    const isOutsideHostTown =
                      Boolean(memberHomeTownId) &&
                      memberHomeTownId !== hostTownId;
                    const isParticipating =
                      participatingTownIds.includes(memberHomeTownId);
                    const isVisitor = isOutsideHostTown && !isParticipating;

                    return (
                      <div
                        key={member.id}
                        className={`p-3 rounded-lg border transition-all flex flex-col justify-between gap-2.5 shadow-2xs ${
                          isAttendanceLocked
                            ? 'bg-white border-surface-container-highest hover:border-border-strong hover:shadow-xs'
                            : isPresent
                              ? 'bg-[#f2f8f3] border-success-border ring-1 ring-brand-secondary/20'
                              : 'bg-white border-surface-container-highest hover:border-outline-variant'
                        }`}
                      >
                        {/* Member Card Header */}
                        <div className="flex items-start gap-2.5 min-w-0">
                          <UserAvatar
                            avatarUrl={member.avatarUrl}
                            name={member.fullName}
                            size="sm"
                            className={
                              isAttendanceLocked
                                ? 'bg-surface-container-low text-primary-container border-surface-container-highest'
                                : isPresent
                                  ? 'bg-secondary-container text-success-text border-success-border'
                                  : 'bg-surface-container-low text-primary-container border-surface-container-highest'
                            }
                          />

                          <div className="flex flex-col min-w-0 flex-1">
                            <span
                              className="font-bold text-xs text-on-surface truncate leading-tight"
                              title={member.fullName}
                            >
                              {member.fullName}
                            </span>
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              <span className="text-[10px] font-semibold text-outline bg-surface-container-low px-1.5 py-0.2 rounded border border-surface-container-highest">
                                {member.role}
                              </span>
                              {isOutsideHostTown && (
                                <span
                                  className="text-[9px] font-semibold px-1.5 py-0.2 rounded border border-peach-container bg-on-primary-container text-primary-container flex items-center gap-0.5 truncate max-w-[85px]"
                                  title={`Hub: ${member.homeTown?.name || 'External Hub'}`}
                                >
                                  <MapPin
                                    size={9}
                                    weight="fill"
                                    className="shrink-0"
                                  />
                                  <span className="truncate">
                                    {member.homeTown?.name || 'External'}
                                  </span>
                                </span>
                              )}
                              {isVisitor && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-[#fceee9] text-primary-container border border-[#f7cdbf]">
                                  {t('attendance:visitor', {
                                    defaultValue: isFrench
                                      ? 'Visiteur'
                                      : 'Visitor',
                                  })}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Attendance State & Action */}
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-surface-container-highest/60">
                          {isAttendanceLocked ? (
                            <>
                              <div className="flex items-center gap-1.5 text-[11px] text-on-surface-variant min-w-0">
                                {checkInTime ? (
                                  <>
                                    <Clock
                                      size={12}
                                      className="text-outline shrink-0"
                                    />
                                    <span className="font-mono text-[11px] text-on-surface-variant truncate">
                                      {new Date(checkInTime).toLocaleTimeString(
                                        [],
                                        {
                                          hour: '2-digit',
                                          minute: '2-digit',
                                        },
                                      )}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-[11px] text-outline truncate">
                                    {isVisitor
                                      ? t('attendance:visitor', {
                                          defaultValue: isFrench
                                            ? 'Visiteur'
                                            : 'Visitor',
                                        })
                                      : member.role || 'Member'}
                                  </span>
                                )}
                              </div>

                              {member.phoneNumber ? (
                                <div className="flex items-center gap-1 text-[11px] text-outline font-mono shrink-0">
                                  <Phone
                                    size={11}
                                    className="text-outline shrink-0"
                                  />
                                  <span>
                                    {formatCameroonPhone(member.phoneNumber)}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-[10px] font-medium text-outline bg-surface-container-low px-1.5 py-0.5 rounded border border-surface-container-highest">
                                  {t('attendance:recorded', {
                                    defaultValue: isFrench
                                      ? 'Enregistré'
                                      : 'Recorded',
                                  })}
                                </span>
                              )}
                            </>
                          ) : !canWrite ? (
                            <>
                              <div className="text-[10px] text-outline truncate">
                                {isPresent && checkInTime ? (
                                  <span className="text-brand-secondary font-mono font-semibold">
                                    In:{' '}
                                    {new Date(checkInTime).toLocaleTimeString(
                                      [],
                                      {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      },
                                    )}
                                  </span>
                                ) : isVisitor ? (
                                  <span className="text-primary-container font-semibold text-[10px]">
                                    {t('attendance:visitor', {
                                      defaultValue: isFrench
                                        ? 'Visiteur'
                                        : 'Visitor',
                                    })}
                                  </span>
                                ) : (
                                  <span className="text-outline">
                                    {t('attendance:status.absent', {
                                      defaultValue: isFrench
                                        ? 'Absent(e)'
                                        : 'Absent',
                                    })}
                                  </span>
                                )}
                              </div>

                              <span
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 shadow-2xs ${
                                  isPresent
                                    ? 'bg-secondary-container text-success-text border border-success-border'
                                    : isVisitor
                                      ? 'bg-on-primary-container text-primary-container border border-peach-container'
                                      : 'bg-surface-container-low text-outline border border-surface-container-highest'
                                }`}
                              >
                                {isPresent && <Check size={12} weight="bold" />}
                                <span>
                                  {isPresent
                                    ? t('attendance:status.present', {
                                        defaultValue: isFrench
                                          ? 'Présent(e)'
                                          : 'Present',
                                      })
                                    : isVisitor
                                      ? t('attendance:visitor', {
                                          defaultValue: isFrench
                                            ? 'Visiteur'
                                            : 'Visitor',
                                        })
                                      : t('attendance:status.absent', {
                                          defaultValue: isFrench
                                            ? 'Absent(e)'
                                            : 'Absent',
                                        })}
                                </span>
                              </span>
                            </>
                          ) : (
                            <>
                              <div className="text-[10px] text-outline truncate">
                                {isPresent && checkInTime ? (
                                  <span className="text-brand-secondary font-mono font-semibold">
                                    In:{' '}
                                    {new Date(checkInTime).toLocaleTimeString(
                                      [],
                                      {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      },
                                    )}
                                  </span>
                                ) : isVisitor ? (
                                  <span className="text-primary-container font-semibold text-[10px]">
                                    {t('attendance:visitor', {
                                      defaultValue: isFrench
                                        ? 'Visiteur'
                                        : 'Visitor',
                                    })}
                                  </span>
                                ) : (
                                  <span className="text-outline">
                                    {t('attendance:status.absent', {
                                      defaultValue: isFrench
                                        ? 'Absent(e)'
                                        : 'Absent',
                                    })}
                                  </span>
                                )}
                              </div>

                              <button
                                type="button"
                                disabled={!isUnlocked}
                                onClick={() =>
                                  handleToggleMember(member, status)
                                }
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-40 shadow-2xs ${
                                  isPresent
                                    ? 'bg-brand-secondary hover:bg-[#3d5b45] text-white shadow-xs'
                                    : 'bg-surface-container-low hover:bg-surface-container text-on-surface-variant border border-surface-container-highest hover:border-primary-container'
                                }`}
                              >
                                {isPresent ? (
                                  <>
                                    <Check size={13} weight="bold" />
                                    <span>
                                      {t('attendance:status.present', {
                                        defaultValue: isFrench
                                          ? 'Présent(e)'
                                          : 'Present',
                                      })}
                                    </span>
                                  </>
                                ) : (
                                  <span>
                                    {isVisitor
                                      ? t('attendance:recordPresent', {
                                          defaultValue: isFrench
                                            ? 'Enregistrer présent'
                                            : 'Record Present',
                                        })
                                      : t('attendance:markPresent', {
                                          defaultValue: isFrench
                                            ? 'Marquer présent'
                                            : 'Mark Present',
                                        })}
                                  </span>
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Guests Tab View: Cards Grid (Strictly 4 per row, matching member cards) */}
          {activeTab === 'guests' && (
            <div className="p-4">
              {displayedGuests.length === 0 ? (
                <div className="p-12 text-center text-xs text-outline">
                  {t('attendance:guest.noGuests', {
                    defaultValue: isFrench
                      ? 'Aucun invité enregistré pour le moment.'
                      : 'No invited guests recorded yet.',
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-4 gap-3.5">
                  {displayedGuests.map((g) => (
                    <div
                      key={g.id}
                      className="p-3 rounded-lg border bg-white border-surface-container-highest hover:border-border-strong hover:shadow-xs transition-all flex flex-col justify-between gap-2.5 shadow-2xs"
                    >
                      {/* Guest Card Header */}
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <UserAvatar
                            name={g.guestInfo.fullName}
                            size="sm"
                            className="bg-surface-container-low text-primary-container border-surface-container-highest"
                          />

                          <div className="flex flex-col min-w-0 flex-1">
                            <span
                              className="font-bold text-xs text-on-surface truncate leading-tight"
                              title={g.guestInfo.fullName}
                            >
                              {g.guestInfo.fullName}
                            </span>
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              <span className="text-[10px] font-semibold text-outline bg-surface-container-low px-1.5 py-0.2 rounded border border-surface-container-highest">
                                {t('attendance:guest.badge', {
                                  defaultValue: isFrench ? 'Invité' : 'Guest',
                                })}
                              </span>
                              {g.checkInTime && (
                                <span className="text-[10px] font-mono text-on-surface-variant bg-surface-container px-1.5 py-0.2 rounded flex items-center gap-1">
                                  <Clock size={10} className="text-outline" />
                                  <span>
                                    {new Date(g.checkInTime).toLocaleTimeString(
                                      [],
                                      {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      },
                                    )}
                                  </span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {canWrite && !isAttendanceLocked && !isCancelled && (
                          <button
                            type="button"
                            onClick={() => handleRemoveGuest(g.id)}
                            disabled={!isUnlocked}
                            className="w-7 h-7 -mr-1 -mt-1 rounded-lg text-error hover:bg-error-container/60 flex items-center justify-center cursor-pointer transition-colors shrink-0 disabled:opacity-40"
                            title={
                              isFrench ? 'Supprimer cet invité' : 'Remove guest'
                            }
                          >
                            <Trash size={14} weight="bold" />
                          </button>
                        )}
                      </div>

                      {/* Guest Notes (if provided) */}
                      {g.guestInfo.notes && (
                        <div
                          className="text-[11px] text-on-surface-variant bg-surface-container-low/70 px-2.5 py-1.5 rounded border border-surface-container line-clamp-2 leading-relaxed"
                          title={g.guestInfo.notes}
                        >
                          <span className="font-semibold text-outline">
                            Note:{' '}
                          </span>
                          {g.guestInfo.notes}
                        </div>
                      )}

                      {/* Guest Card Footer */}
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-surface-container-highest/60">
                        <div className="flex items-center gap-1.5 text-[11px] text-on-surface-variant min-w-0">
                          {g.checkInTime ? (
                            <>
                              <Clock
                                size={12}
                                className="text-outline shrink-0"
                              />
                              <span className="font-mono text-[11px] text-on-surface-variant truncate">
                                {new Date(g.checkInTime).toLocaleTimeString(
                                  [],
                                  {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  },
                                )}
                              </span>
                            </>
                          ) : (
                            <span className="text-[10px] font-medium text-outline bg-surface-container-low px-1.5 py-0.5 rounded border border-surface-container-highest">
                              {t('attendance:recorded', {
                                defaultValue: isFrench
                                  ? 'Enregistré'
                                  : 'Recorded',
                              })}
                            </span>
                          )}
                        </div>

                        {g.guestInfo.phoneNumber ? (
                          <div className="flex items-center gap-1 text-[11px] text-outline font-mono shrink-0">
                            <Phone
                              size={11}
                              className="text-outline shrink-0"
                            />
                            <span>
                              {formatCameroonPhone(g.guestInfo.phoneNumber)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-outline italic">
                            {isFrench ? 'Pas de numéro' : 'No phone'}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add Guest Modal */}
      {isAddGuestModalOpen && (
        <div className="fixed inset-0 z-50 bg-text-primary/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-md border border-surface-container-highest shadow-2xl max-w-md w-full overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-5 flex items-center justify-between border-b border-surface-container bg-[#faf8f6]/50">
              <h3 className="font-bold text-base text-on-surface">
                {t('attendance:guest.addGuest')}
              </h3>
              <button
                type="button"
                onClick={() => setIsAddGuestModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-outline hover:text-on-surface transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={handleAddGuest}
              className="p-6 flex flex-col gap-4 text-xs"
            >
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="guest-fullname-input"
                  className="font-bold text-on-surface"
                >
                  {t('attendance:guest.fullName')}{' '}
                  <span className="text-primary-container">*</span>
                </label>
                <input
                  id="guest-fullname-input"
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="e.g. Marie Claire Fotso"
                  className="w-full h-10 px-3.5 bg-surface-container-low focus:bg-white text-xs rounded-lg border border-surface-container-highest focus:border-primary-container outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="guest-phone-input"
                    className="font-bold text-on-surface"
                  >
                    {t('attendance:guest.phoneNumber')}
                  </label>
                  <span className="text-[10px] text-outline font-mono">
                    {guestPhone.replace(/\D/g, '').length}/9 digits
                  </span>
                </div>
                <div className="flex items-center h-10 w-full bg-surface-container-low rounded-md border border-surface-container-highest focus-within:border-primary-container focus-within:bg-white transition-all overflow-hidden">
                  <div className="flex items-center gap-1 pl-3 pr-2 border-r border-surface-container-highest bg-surface-container/60 shrink-0 select-none">
                    <span className="text-xs font-bold text-on-surface-variant">
                      🇨🇲 +237
                    </span>
                  </div>
                  <input
                    id="guest-phone-input"
                    type="tel"
                    value={guestPhone}
                    onChange={handleGuestPhoneChange}
                    placeholder="6xx xx xx xx"
                    maxLength={14}
                    className="flex-1 h-full px-3 text-xs text-on-surface outline-none bg-transparent font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="guest-notes-input"
                  className="font-bold text-on-surface"
                >
                  {t('attendance:guest.notes')}
                </label>
                <textarea
                  id="guest-notes-input"
                  rows={2}
                  value={guestNotes}
                  onChange={(e) => setGuestNotes(e.target.value)}
                  placeholder="Invited by, visitor background..."
                  className="w-full p-3 bg-surface-container-low focus:bg-white text-xs rounded-lg border border-surface-container-highest focus:border-primary-container outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-surface-container">
                <button
                  type="button"
                  onClick={() => setIsAddGuestModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-white border border-surface-container-highest text-on-surface-variant font-bold text-xs hover:bg-surface-container-low cursor-pointer"
                >
                  {t('common:cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-primary-container hover:bg-brand-primary-hover text-white font-bold text-xs shadow-xs cursor-pointer"
                >
                  {t('attendance:guest.confirmAdd')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Lock Attendance Modal */}
      {isLockModalOpen && (
        <div className="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white rounded-md border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col">
            <div className="p-6 border-b border-surface-container flex items-start justify-between bg-[#fffbf9]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-warning-subtle border border-warning-border text-on-peach-container flex items-center justify-center shrink-0">
                  <Lock size={22} weight="bold" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-on-surface">
                    Finalize & Lock Attendance
                  </h3>
                  <p className="text-xs text-outline truncate max-w-xs">
                    {activity.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsLockModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-surface-container-low hover:bg-surface-container border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-4">
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Are you sure you want to finalize and seal attendance for this
                activity? Once locked, check-in records are preserved and cannot
                be altered without an
                <strong className="text-on-surface"> AP</strong> override.
              </p>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="lock-notes-input"
                  className="text-xs font-bold text-on-surface"
                >
                  Closing Notes or Summary (Optional)
                </label>
                <input
                  id="lock-notes-input"
                  type="text"
                  value={lockReason}
                  onChange={(e) => setLockReason(e.target.value)}
                  placeholder="e.g. Roll call finalized by coordinator"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low/60 border border-surface-container-highest text-xs text-on-surface focus:outline-none focus:border-primary-container"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-surface-container">
                <button
                  type="button"
                  onClick={() => setIsLockModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-surface-container-highest text-on-surface-variant font-bold text-xs hover:bg-surface-container-low cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmLock}
                  disabled={lockMutation.isPending}
                  className="px-5 py-2 rounded-xl bg-success-text hover:bg-[#233f2c] text-white font-bold text-xs shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Lock size={14} weight="bold" />
                  <span>
                    {lockMutation.isPending ? 'Sealing...' : 'Confirm & Lock'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Unlock Attendance Modal */}
      {isUnlockModalOpen && (
        <div className="fixed inset-0 z-50 bg-on-surface/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white rounded-md border border-surface-container-highest shadow-2xl overflow-hidden flex flex-col">
            <div className="p-6 border-b border-surface-container flex items-start justify-between bg-[#fffbf9]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-on-primary-container border border-peach-container text-primary-container flex items-center justify-center shrink-0">
                  <LockOpen size={22} weight="bold" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-on-surface">
                    AP Attendance Unlock
                  </h3>
                  <p className="text-xs text-outline truncate max-w-xs">
                    Administrative Override
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsUnlockModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-surface-container-low hover:bg-surface-container border border-surface-container-highest flex items-center justify-center text-outline hover:text-on-surface cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-4">
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Unlocking will reopen roll call for coordinator editing. An
                administrative audit record will be permanently logged with your
                AP credentials.
              </p>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="unlock-reason-input"
                  className="text-xs font-bold text-on-surface"
                >
                  Administrative Justification{' '}
                  <span className="text-error">*</span>
                </label>
                <textarea
                  id="unlock-reason-input"
                  rows={3}
                  value={unlockReason}
                  onChange={(e) => setUnlockReason(e.target.value)}
                  placeholder="Provide detailed justification (e.g. Correcting late attendance recorded in error)..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low/60 border border-surface-container-highest text-xs text-on-surface focus:outline-none focus:border-primary-container resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-surface-container">
                <button
                  type="button"
                  onClick={() => setIsUnlockModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-surface-container-highest text-on-surface-variant font-bold text-xs hover:bg-surface-container-low cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmUnlock}
                  disabled={unlockMutation.isPending || !unlockReason.trim()}
                  className="px-5 py-2 rounded-xl bg-primary-container hover:bg-brand-primary-hover text-white font-bold text-xs shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  <LockOpen size={14} weight="bold" />
                  <span>
                    {unlockMutation.isPending
                      ? 'Unlocking...'
                      : 'Confirm Unlock'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
