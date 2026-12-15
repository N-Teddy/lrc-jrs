import {
  toast,
  useAllMembersQuery,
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
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { matchesSearch } from '../../../shared/filtering';
import { formatCameroonPhoneInput } from '../../../shared/formatting';
import { isActivityStarted } from '../utils/activity-ui.utils';

export interface MemberAttendanceState {
  member: IUser;
  status: AttendanceStatus;
  checkInTime?: string;
}

export interface GuestAttendanceState {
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

export function useAttendanceRoster(activity: IActivity) {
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
  const {
    data: attendanceData,
    isLoading: isAttendanceLoading,
    isFetching: isFetchingAttendance,
    error: attendanceError,
    refetch: refetchAttendance,
  } = useAttendanceQuery(activity.id);
  const isAttendanceReady = !isAttendanceLoading && !attendanceError;
  const [attendanceVersion, setAttendanceVersion] = useState(0);

  useEffect(() => {
    if (attendanceData) setAttendanceVersion(attendanceData.version);
  }, [attendanceData]);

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
    isAttendanceReady &&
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
    if (
      !isAttendanceReady ||
      lockMutation.isPending ||
      recordAttendanceMutation.isPending
    ) {
      return;
    }
    try {
      if (isDirty) {
        const saved = await handleSaveAttendance();
        if (!saved) return;
      }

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

  const { data: membersData, isLoading: isMembersLoading } = useAllMembersQuery(
    isInterTown ? { townIds: rosterTownIds } : { townId: activity.townId },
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

  const guestsPresentCount = useMemo(
    () =>
      guestRecords.filter((guest) => guest.status === AttendanceStatus.PRESENT)
        .length,
    [guestRecords],
  );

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
        matchesSearch(m.member.fullName, query) ||
        matchesSearch(m.member.phoneNumber, query) ||
        matchesSearch(m.member.role, query) ||
        matchesSearch(m.member.homeTown?.name, query),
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

  const handleSetGuestStatus = (id: string, status: AttendanceStatus) => {
    if (!isEditable) return;
    setGuestRecords((prev) =>
      prev.map((guest) =>
        guest.id === id
          ? {
              ...guest,
              status,
              checkInTime:
                status === AttendanceStatus.PRESENT
                  ? guest.checkInTime || new Date().toISOString()
                  : undefined,
            }
          : guest,
      ),
    );
  };

  // Submit attendance to backend
  const handleSaveAttendance = async (): Promise<boolean> => {
    if (!isAttendanceReady) return false;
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

    // Guests retain their recorded status; new walk-ins default to present.
    for (const g of guestRecords) {
      attendeesPayload.push({
        attendeeType: AttendeeType.GUEST,
        guestInfo: g.guestInfo,
        status: g.status,
        checkInTime:
          g.status === AttendanceStatus.PRESENT
            ? g.checkInTime || new Date().toISOString()
            : undefined,
      });
    }

    try {
      const savedAttendance = await recordAttendanceMutation.mutateAsync({
        activityId: activity.id,
        dto: {
          activityId: activity.id,
          expectedVersion: attendanceVersion,
          attendees: attendeesPayload,
        },
      });
      setAttendanceVersion(savedAttendance.version);
      setInitialSnapshot(currentSnapshot);
      return true;
    } catch {
      // HttpService displays the localized API error.
      return false;
    }
  };

  return {
    t,
    isFrench,
    canWrite,
    canManageAttendance,
    isPrivileged,
    isCurrentUserAp,
    activeTab,
    setActiveTab,
    memberSearch,
    setMemberSearch,
    isSearchingGlobal,
    isCancelled,
    isScheduled,
    actuallyStarted,
    simulatedUnlocked,
    setSimulatedUnlocked,
    isUnlocked,
    isAttendanceLocked,
    isEditable,
    isLockModalOpen,
    setIsLockModalOpen,
    isUnlockModalOpen,
    setIsUnlockModalOpen,
    lockReason,
    setLockReason,
    unlockReason,
    setUnlockReason,
    handleConfirmLock,
    handleConfirmUnlock,
    isAddGuestModalOpen,
    setIsAddGuestModalOpen,
    guestName,
    setGuestName,
    guestPhone,
    setGuestPhone,
    guestNotes,
    setGuestNotes,
    handleGuestPhoneChange,
    handleAddGuest,
    isMembersLoading,
    isAttendanceLoading,
    isAttendanceError: Boolean(attendanceError),
    isFetchingAttendance,
    isAttendanceReady,
    refetchAttendance,
    filteredMembers,
    displayedGuests,
    totalTownMembers,
    membersPresentCount,
    guestsPresentCount,
    totalPresentCount,
    turnoutRate,
    isDirty,
    handleSaveAttendance,
    handleToggleMember,
    handleMarkAllPresent,
    handleClearAll,
    handleRemoveGuest,
    handleSetGuestStatus,
    lockMutation,
    unlockMutation,
    recordAttendanceMutation,
  };
}
