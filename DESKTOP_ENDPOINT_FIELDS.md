# Desktop Client: Endpoint → Response Fields Actually Consumed by UI

Exact fields **read/displayed by components** from each endpoint response. Not interface definitions — only what the frontend actually renders or uses for logic. Request-body fields are noted briefly for context.

Source: `apps/desktop/src` component reads + `packages/client-core/src/hooks`. API base: `VITE_API_URL || 'http://localhost:3000/api'`.

---

## 1. Authentication

### POST /auth/login
Consumer: `LoginScreen` → `useAuth().signIn`
Response fields consumed:
- `accessToken`, `refreshToken`, `expiresIn`, `requiresPasswordChange`, `setupToken`, `message`
- `user.id`, `user.fullName`, `user.phoneNumber`, `user.role`, `user.homeTownId`, `user.isActivePC`
- `user.account.hasAppAccess`, `user.account.isAccessRevoked`, `user.account.allowedReadTownIds`
- `user.preferredLanguage`, `user.email`, `user.avatarUrl`, `user.gender`

### POST /auth/complete-setup
Consumer: `FirstTimeSetupScreen`
Response: same as login — consumes `accessToken`, `refreshToken`, `user.*` above.

### POST /auth/forgot-password
Consumer: `ForgotPasswordScreen`
Response fields consumed: `sent`, `channel`, `maskedDestination`, `expiresInMinutes`, `message`

### POST /auth/verify-otp
Consumer: `VerifyOtpScreen`
Response fields consumed: `valid`, `resetToken`, `expiresInMinutes`, `message`

### POST /auth/reset-password
Consumer: `ResetPasswordScreen`
Response fields consumed: `success`, `message`

### POST /auth/change-password
Consumer: `ChangePasswordModal`
Response fields consumed: `success`, `message`

### POST /auth/signout
Consumer: `useAuth().signOut`
No UI fields consumed beyond success.

---

## 2. Users / Members

### GET /users (paginated list)
Consumers: `AccountsDirectoryTable` (AccessFeature), `ActivityAttendanceRoster` (roster + global search), `ChangeTownPcModal` (candidate picker), `AccessFeature` (local filtering)
Response fields **actually read/displayed**:

`items[]` per member:
- `id` — row key, detail link, menu key
- `avatarUrl` — `UserAvatar`
- `fullName` — display name, clickable to view detail
- `phoneNumber` — formatted via `formatCameroonPhone`, WhatsApp `wa.me` link
- `isWhatsappVerified` — WhatsApp badge/icon
- `email` — displayed if present
- `role` — role badge via `getRoleDisplayInfo(role)`
- `account.isAccessRevoked` — "Suspended" vs "Active" portal status
- `isTemporaryPassword` — "Temp Code Active" status
- `account.allowedReadTownIds` — matched against `availableTowns` to show cross-hub scope chips
- `homeTownId` — used to look up home town from `availableTowns`
- `homeTown` (fallback object) — `name`, `code` displayed as home hub
- `role === 'PC'` — controls "Change Town PC" menu option visibility

Pagination metadata:
- `total` — "Showing X of Y members"
- `page`, `limit` — pagination control

Query params consumed by caller: `page`, `limit`, `search`, `townId`, `townIds`, `role`, `isJr`, `hasAppAccess`, `isAccessRevoked` (local filter, not sent)

### GET /users/stats
Consumer: `AccessStatsOverview` (via `AccessFeature`)
Response fields consumed:
- `appAccessCount` — total portal accounts KPI
- `totalMembers` — denominator for onboarding %
Query param: `townId` (optional)

### GET /users/:id (detail)
Consumer: `MemberDetailPage` → `useMemberDetailQuery`
Response fields consumed:
- `id`, `fullName`, `avatarUrl`, `phoneNumber`, `email`, `role`, `gender`, `dateOfBirth`, `integrationDate`
- `homeTownId`, `homeTown` → `name`, `code`
- `account.hasAppAccess`, `account.isAccessRevoked`
- `isActivePC` — "Active PC" crown badge
- `isTemporaryPassword` — credential status
- `createdAt` — "Registered On" date
- `intakeStatus` — "Pending Review" banner
- `transferHistory[]` → `fromTownId`, `toTownId`, `transferredAt`, `transferredBy`, `reason`
- `isWhatsappVerified` — WhatsApp direct link badge

### POST /users (create member)
Consumer: `RegisterMemberModal` → `useCreateMemberMutation`
Response fields consumed: `id` (new member id); remainder informational.
Request fields sent: `fullName`, `gender`, `dateOfBirth`, `integrationDate?`, `phoneNumber`, `email?`, `role`, `hasAppAccess`, `preferredLanguage?`, `avatar` (file)

### PATCH /users/:id (update member)
Consumer: `EditMemberModal` → `useUpdateMemberMutation`
Response fields consumed: updated member fields (used to refresh local state).
Request fields sent: `fullName`, `gender`, `dateOfBirth`, `integrationDate?`, `phoneNumber`, `email?`, `role`, `preferredLanguage?`, `avatar` (file)

### PATCH /users/:id/access (update access)
Consumer: `ManageAccessModal`, `AccessFeature` / `TransfersFeature` / `MembersFeature` → `useUpdateMemberAccessMutation`
Response fields consumed: `account.hasAppAccess`, `account.isAccessRevoked`, `account.allowedReadTownIds`
Request fields sent: `hasAppAccess?`, `isAccessRevoked?`, `resendInvite?`, `channel?`, `allowedReadTownIds?`, `preferredLanguage?`

### DELETE /users/:id
Consumer: member delete (AP only)
Response: success only; no UI fields consumed beyond success toast.

### POST /users/invite
Consumer: **no desktop caller found** (`useInviteUserMutation` exists in client-core but is unused in current build).

### POST /users/:userId/transfer
Consumer: `InitiateTransferModal`, `TransferTownModal` → `useTransferTownMutation`
Response (`IUser`) fields consumed: updated member record.
Request fields sent: `toTownId`, `reason?`

---

## 3. Towns

### GET /towns
Consumers: `ChangeTownPcModal`, `InitiateTransferModal`, `TownScopeModal`, `ActivityFormModal`, `AccessFeature` (availableTowns for scope matching)
Response fields consumed per town:
- `id` — select value, scope matching key
- `name` — select label, display name
- `code` — display code

### POST /towns / PATCH /towns/:id
Not clearly consumed by desktop components found.

---

## 4. Dashboard

### GET /dashboard/overview
Consumer: `DashboardOverview` → `useDashboardOverviewQuery`
Query params consumed: `townId`, `period`

Response fields **actually read/displayed**:

`hasBirthdayToday` (boolean) — triggers celebration overlay
`todayCelebrants[]` / `upcomingBirthdays[]` (IUpcomingBirthday):
- `id`, `fullName`, `avatarUrl`, `phoneNumber`, `ageTurning`, `birthDay`, `daysUntil`, `isToday`, `homeTownName`

`attendanceTrend[]` (IAttendanceTrendPoint):
- `date`, `title`, `membersPresent`, `guestsPresent`, `turnoutRate`, `activityId`

`kpis` (IDashboardKpis):
- `totalMembers` — member count KPI
- `activeJrCount` — active JR count KPI + %
- `averageAttendanceRate` — avg attendance %
- `totalGuestsReached` — guests reached KPI
- `guestAttendanceRate` — guest % of audience
- `upcomingActivitiesCount`, `completedActivitiesCount` — used for breakdown total

`activityTypeDistribution[]` (IActivityTypeDistribution):
- `type`, `count` — activity type breakdown bar

`operationalAlerts` (IOperationalAlerts):
- `pendingIntakesCount`, `unsealedAttendanceCount`, `missingReportsCount` — health score

`recentActivities[]` (IRecentActivitySummary):
- `id`, `title`, `startDate`, `activityType`, `totalPresent`, `isAttendanceLocked`, `turnoutRate`

---

## 5. Activities

### GET /activities (paginated list)
Consumers: `ActivityTableView`, `ActivityCardGridView`, `ActivityCalendarView` (via `ActivitiesFeature`)
Query params consumed: `page`, `limit`, `townId`, `year`, `month`, `activityType`, `status`, `search`

Response fields consumed `items[]` per activity:
- `id` — row/card key, detail link
- `title` — activity title
- `activityType` — type badge via `getActivityTypeConfig`
- `startDate`, `endDate` — date/time range via `formatActivityDateRange`
- `townId`, `hostTownId` — host town determination
- `town` → `name`, `code` — host town display
- `hostTown` → `name` — inter-town host label
- `includedTownIds` — participating towns chip/count
- `status` — status badge via `getActivityStatusConfig`
- `remindersSent[]` — D-7 / D-14 reminder pills (`includes('1_WEEK')`, `includes('2_WEEKS')`)
- `attendanceCount` (via `getActivityTurnoutStats`) — `members`, `guests`, `total` attendees

Pagination: `total`, `page`, `limit`

### GET /activities/:id (detail)
Consumer: `ActivityDetailPage`, `ActivityAttendanceRoster` (activity header)
Response fields consumed (IActivity):
- `id`, `title`, `activityType`, `startDate`, `endDate`, `townId`, `hostTownId`
- `town` → `name`, `code`; `hostTown` → `name`
- `includedTownIds`, `locationVenue`, `notes`
- `status`, `isAttendanceLocked`, `attendanceLockedAt`, `attendanceLockedBy`, `attendanceLockedByName`
- `attendanceCount` → `members`, `guests`, `total`
- `report`, `reports[]` → `webViewLink`, `folderId`
- `remindersSent[]`, `changeHistory[]`
- `createdBy`, `createdAt`, `updatedAt`

### POST /activities (create)
Consumer: `ActivityFormModal` (create) → `useCreateActivityMutation`
Response fields consumed: `id` (new activity id).
Request fields sent: `title`, `activityType`, `startDate`, `endDate?`, `townId`, `notes?`, `hostTownId?`, `includedTownIds?`, `status?`

### PATCH /activities/:id (update)
Consumer: `ActivityFormModal` (edit) → `useUpdateActivityMutation`
Response fields consumed: updated activity.
Request fields sent: `title?`, `activityType?`, `startDate?`, `endDate?`, `townId?`, `notes?`, `status?`, `changeReason?`, `includedTownIds?`

### DELETE /activities/:id
Consumer: `DeleteActivityDialog` → `useDeleteActivityMutation`
Response: success only.

---

## 6. Attendance

### GET /activities/:id/attendance
Consumer: `ActivityAttendanceRoster` → `useAttendanceQuery(activity.id)`
Response fields consumed:
- `id`, `activityId`, `recordedBy`, `recordedAt`
- `isLocked`, `lockedAt`, `lockedBy`, `lockReason`
- `attendees[]` per attendee:
  - `attendeeType` (MEMBER | GUEST)
  - `memberId`
  - `member` → `id`, `fullName`, `phoneNumber`, `email`, `role`, `homeTownId`, `avatarUrl`
  - `guestInfo` → `fullName`, `phoneNumber?`, `notes?`
  - `checkInTime`, `status`
- `summary` → `totalPresent`, `membersPresent`, `guestsPresent`

### POST /activities/attendance (record)
Consumer: `ActivityAttendanceRoster` → `useRecordAttendanceMutation`
Response: success only (toast).
Request fields sent: `activityId`, `attendees[]` (`attendeeType`, `memberId?`, `guestInfo?`, `status`, `checkInTime?`)

### PATCH /activities/:id/attendance/lock
Consumer: `ActivityAttendanceRoster` → `useLockAttendanceMutation`
Response: success only. Request fields sent: `activityId`, `reason`

### PATCH /activities/:id/attendance/unlock
Consumer: `ActivityAttendanceRoster` → `useUnlockAttendanceMutation`
Response: success only. Request fields sent: `activityId`, `reason`

---

## 7. Notifications

### GET /notifications (paginated)
Consumer: `NotificationsFeature` → `useNotificationsQuery`
Query params consumed: `unreadOnly` (boolean), `limit`

Response fields consumed:
- `data[]` per notification:
  - `_id` (or `id`) — row key, mark-read mutation target
  - `titleKey`, `titleParams?` — rendered title via `t()`
  - `bodyKey`, `bodyParams?` — rendered body via `t()`
  - `resource` → `entityType` (category badge/icon), `resource?.townId` (town filter + access check)
  - `townId` — town filter + lookup against `availableTowns` → `name`
  - `action` — category fallback
  - `read` — unread indicator styling, mark-read button visibility
  - `createdAt` — relative time display
  - `level` (WARNING | ERROR | default) — icon/badge override
- `total` — "All (N)" tab count
- `unreadCount` — from `useUnreadNotificationCountQuery()` → `count` (number), unread badge in header

### PATCH /notifications/:id/read
Consumer: `NotificationsFeature` → `useMarkNotificationReadMutation`
Response: success only. Request: `item._id`

### PATCH /notifications/read-all
Consumer: `NotificationsFeature` → `useMarkAllNotificationsReadMutation`
Response: success only.

---

## 8. Registration Links / Intake

### GET /registration-links
Consumer: `IntakeLinksModal`
Response fields consumed: link `id`, `code`/`token`, `townId`, `expiresAt`, `maxUses`, `usedCount`, `isActive`, `createdAt` (exact field names depend on DTO — `registration-link.interface.ts` was not fully read).

### POST /registration-links
Consumer: create intake link
Request fields sent: `townId`, `expiresAt`, `maxUses?`, `role?`

### POST /registration-links/review (or similar)
Consumer: `IntakeReviewsTab` → reviews a member's intake
Request fields sent (`IReviewMemberDto`): `memberId`, `status` (`APPROVED`|`REJECTED`), `note?`
Response: updated member intake status.

---

## 9. Transfers

### POST /users/:userId/transfer
Consumer: `InitiateTransferModal`, `TransferTownModal` → `useTransferTownMutation`
Response (`IUser`) fields consumed: updated member record.
Request fields sent: `toTownId`, `reason?`

---

## 10. Access / Change PC

### POST /users/change-pc
Consumer: `ChangeTownPcModal` → `useChangeTownPcMutation`
Response fields consumed: `message` (toast), `newPc` (`IUser`: id, fullName...), `outgoingPc?` (`IUser`)
Request fields sent: `townId`, `newPcUserId`, `outgoingPcUserId?`, `outgoingPcDisposition?`

### PATCH /users/:id/access
Consumer: `ManageAccessModal`, `AccessFeature`
Response fields consumed: `account.hasAppAccess`, `account.isAccessRevoked`, `account.allowedReadTownIds`
Request fields sent: `hasAppAccess?`, `isAccessRevoked?`, `resendInvite?`, `channel?`, `allowedReadTownIds?`, `preferredLanguage?`

---

## 11. Drive

### GET /drive/files, GET /drive/folders
Consumer: `DriveExplorerFeature` → `useDriveFilesQuery`, `useDriveFoldersQuery`
Response fields consumed per item (`IDriveFileVaultItem`, `IDriveFolderOption`):
- `id` — item key, selection, breadcrumb
- `name` — display name, folder label
- `parentId` / `folderId` — parent-child tree building
- `mimeType` / `type` — file vs folder distinction
- `size` — file size
- `createdAt`, `updatedAt` — timestamps
- `webViewLink` — open file link
- `downloadUrl` — download
- `thumbnailUrl` — preview
- `path` — breadcrumb trail
*(Note: drive DTOs were not directly read; confirm exact field names with backend.)*

### POST /drive/files (upload)
Consumer: `DriveExplorerFeature` → `useUploadStandaloneDriveFilesMutation`
Response: uploaded file item (`IDriveFileVaultItem`).

### POST /drive/folders (create folder)
Consumer: `DriveExplorerFeature` → `useCreateDriveFolderMutation`
Response: created folder item (`id`, `name`).

### PATCH /drive/folders/:id (rename)
Consumer: `DriveExplorerFeature` → `useRenameDriveFolderMutation`
Response: renamed folder.

### DELETE /drive/files/:id, DELETE /drive/folders/:id
Consumer: `DriveExplorerFeature` → delete mutations
Response: success only.

---

## 12. First-Time Setup / Onboarding

### POST /auth/complete-setup
Consumer: `FirstTimeSetupScreen`
Response (`ILoginResponse`) fields consumed: `accessToken`, `refreshToken`, `user` (full `IAuthUser` shape listed in Auth section).

---

## Endpoints Defined but NOT Called by Desktop

- `useRegisterPushTokenMutation` — no desktop caller found.
- `useInviteUserMutation` (POST /users/invite) — no desktop caller found (invite flow appears to be via registration links / access mutation instead).

---

## Backend Customization Notes

For each endpoint, return at minimum the **Response fields consumed** listed above. Key subsets the desktop UI depends on:

1. **`GET /users`** — `items[].account.{hasAppAccess, isAccessRevoked, allowedReadTownIds}`, `items[].homeTown.{name, code}`, `items[].isWhatsappVerified`, `items[].isTemporaryPassword`.
2. **`GET /users/:id`** — `transferHistory[]` with nested `fromTownId`/`toTownId`/`transferredAt`/`transferredBy`/`reason`, `account.*`, `intakeStatus`.
3. **`GET /activities`** — `attendanceCount.{members, guests, total}`, `remindersSent[]`, `town.{name, code}`, `hostTown.{name}`.
4. **`GET /activities/:id/attendance`** — full `attendees[]` with nested `member` and `guestInfo`, plus `summary`.
5. **`GET /dashboard/overview`** — `kpis.*`, `attendanceTrend[].{membersPresent, guestsPresent, turnoutRate}`, `activityTypeDistribution[].{type, count}`, `operationalAlerts.*`, `upcomingBirthdays[]`, `recentActivities[]`.
6. **`GET /notifications`** — `titleKey`/`titleParams`, `bodyKey`/`bodyParams`, `resource.entityType`, `resource.townId`, `townId`, `read`, `createdAt`, `level`.
7. **`POST /users/change-pc`** — return `message`, `newPc`, `outgoingPc?` so the modal can toast and refresh.
