# Desktop Client: Component → Data Displayed → Endpoint

Lists every table, card, modal, screen, and list component in `apps/desktop`, the **data fields it actually displays**, and the **endpoint** that supplies them.

Separate from `DESKTOP_ENDPOINT_FIELDS.md` (which is endpoint-first). This is component-first.

Source: `apps/desktop/src` component reads + `packages/client-core/src/hooks`. API base: `VITE_API_URL || 'http://localhost:3000/api'`.

---

## Auth Screens & Modals

### LoginScreen (`features/auth/components/LoginScreen.tsx`)
Endpoint: `POST /auth/login`
Data displayed: none from response (submits credentials); on success stores `accessToken`, `refreshToken`, `user.*` in auth context.

### ForgotPasswordScreen (`features/auth/components/ForgotPasswordScreen.tsx`)
Endpoint: `POST /auth/forgot-password`
Data displayed: `sent`, `channel`, `maskedDestination`, `expiresInMinutes`, `message` (toast/status).

### VerifyOtpScreen (`features/auth/components/VerifyOtpScreen.tsx`)
Endpoint: `POST /auth/verify-otp`
Data displayed: `valid`, `resetToken`, `expiresInMinutes`, `message`.

### ResetPasswordScreen (`features/auth/components/ResetPasswordScreen.tsx`)
Endpoint: `POST /auth/reset-password`
Data displayed: `success`, `message`.

### FirstTimeSetupScreen (`features/auth/components/FirstTimeSetupScreen.tsx`)
Endpoint: `POST /auth/complete-setup`
Data displayed: stores `accessToken`, `refreshToken`, `user.*` (full `IAuthUser`) in auth context.

### ChangePasswordModal (`features/auth/components/ChangePasswordModal.tsx`)
Endpoint: `POST /auth/change-password`
Data displayed: `success`, `message`.

---

## Members / Access Components

### AccountsDirectoryTable (`features/access/components/AccountsDirectoryTable.tsx`)
Endpoint: `GET /users` (called by `AccessFeature` via `useMembersQuery`)
Data displayed per row:
- `id` — row key / detail link target
- `avatarUrl` — `UserAvatar`
- `fullName` — clickable name
- `phoneNumber` — formatted phone + `wa.me` WhatsApp link
- `isWhatsappVerified` — WhatsApp badge
- `email` — email address (if present)
- `role` — role badge (via `getRoleDisplayInfo`)
- `account.isAccessRevoked` — "Suspended" / "Active" portal status
- `isTemporaryPassword` — "Temp Code Active" status
- `account.allowedReadTownIds` — matched to `availableTowns` to show cross-hub scope chips
- `homeTownId` + `homeTown` → `name`, `code` — home hub chip
- `role === 'PC'` — shows "Change Town PC" menu option

Pagination metadata displayed:
- `total` — "Showing X of Y members"
- `page`, `limit` — pagination control

### AccessStatsOverview (`features/access/components/AccessStatsOverview.tsx`)
Endpoint: `GET /users/stats` (called by `AccessFeature` via `useMemberStatsQuery`)
Data displayed:
- `appAccessCount` — total portal accounts KPI
- `totalMembers` — denominator for onboarding percentage bar

### MemberDetailPage (`features/members/components/MemberDetailPage.tsx`)
Endpoint: `GET /users/:id` (via `useMemberDetailQuery`)
Also reads: `GET /towns` (via `useTownsQuery`) for town name/code lookups.

Data displayed:
- **Identity tab**: `fullName`, `avatarUrl`, `gender`, `dateOfBirth`, `integrationDate`, `phoneNumber`, `email`, `role`, `homeTown` → `name`, `code`, `isWhatsappVerified`, `isJr`, `account.hasAppAccess`, `account.isAccessRevoked`, `isTemporaryPassword`, `createdAt`, `isActivePC`
- **Pending intake banner**: `intakeStatus === 'PENDING_REVIEW'`
- **Transfers tab**: `transferHistory[]` → `fromTownId`, `toTownId`, `transferredAt`, `transferredBy`, `reason`; `createdAt` (initial enrollment)
- **Attendance tab**: passed to `MemberAttendanceHistoryTab` (uses `member.id`)
- **Access tab**: `account.allowedReadTownIds[]` → cross-hub scope chips

### ManageAccessModal (`features/members/components/ManageAccessModal.tsx`)
Endpoint: `PATCH /users/:id/access` (mutation only; displays current member data passed in as prop from `GET /users/:id`)
Data displayed (from `member` prop, not a fresh fetch):
- `member.account.hasAppAccess`, `member.account.isAccessRevoked` — active/suspended status
- `member.phoneNumber`, `member.email` — login identifier / registered email
- `member.isTemporaryPassword` — temp password active state
- `member.preferredLanguage`, `member.isWhatsappVerified` — invite channel/language defaults

### ChangeTownPcModal (`features/access/components/ChangeTownPcModal.tsx`)
Endpoints:
- `GET /towns` (via `useTownsQuery`) — town options
- `GET /users` (via `useMembersQuery` with `townId`) — town members for PC candidates
- `POST /users/change-pc` — submits transition

Data displayed:
- Towns: `id`, `name`, `code` (town selector)
- Members: `id`, `fullName`, `phoneNumber`, `avatarUrl`, `role`, `isActivePC`, `account.hasAppAccess`, `dateOfBirth` (age calc 18–30), `homeTownId`
- Form state: `townId`, `newPcUserId`, `outgoingPcUserId`, `outgoingPcDisposition`

### BatchInviteModal (`features/access/components/BatchInviteModal.tsx`)
Endpoints:
- `GET /users` (offline members, `hasAppAccess: false`) — via `AccessFeature`
- `PATCH /users/:id/access` — batch invite mutation

Data displayed: member `id`, `fullName`, `phoneNumber` (offline members list for batch invite selection).

### TownScopeModal (`features/access/components/TownScopeModal.tsx`)
Endpoint: `PATCH /users/:id/access` (mutation; member data passed as prop)
Data displayed: `member.account.allowedReadTownIds[]` matched to `availableTowns` for scope chips.

---

## Activities Components

### ActivitiesFeature (`features/activities/components/ActivitiesFeature.tsx`)
Endpoints:
- `GET /activities` (via `useActivitiesQuery`)
- `GET /activities/stats` (via `useActivityStatsQuery`)
- `GET /activities/:id` (via `useActivityDetailQuery`, for direct nav from notification)

Data displayed:
- Activity list (passed to table/grid/calendar views)
- Stats KPIs passed to `ActivityStatsOverview`

### ActivityTableView (`features/activities/components/ActivityTableView.tsx`)
Endpoint: `GET /activities` (data passed as prop from `ActivitiesFeature`)
Data displayed per row:
- `id` — row key
- `title` — activity title
- `activityType` — type badge/icon
- `startDate`, `endDate` — date & time range
- `townId`, `hostTownId`, `town` → `name`, `hostTown` → `name` — host town
- `includedTownIds` — participating towns chip/count
- `status` — status badge
- `remindersSent[]` — D-7 / D-14 reminder pills
- `attendanceCount` → `members`, `guests`, `total` — attendee counts

Pagination: `total`, `page`, `limit`

### ActivityCardGridView (`features/activities/components/ActivityCardGridView.tsx`)
Endpoint: `GET /activities` (data passed as prop)
Data displayed per card:
- `id`, `title`, `activityType`, `startDate`, `endDate`
- `town`, `hostTown`, `includedTownIds` — host/participating town info
- `status` — status badge
- `remindersSent[]` — reminder pills
- `attendanceCount` → `members`, `guests`, `total` — attendee strip

### ActivityCalendarView (`features/activities/components/ActivityCalendarView.tsx`)
Endpoint: `GET /activities` (data passed as prop)
Data displayed: `id`, `title`, `startDate`, `endDate`, `status`, `activityType` (calendar events).

### ActivityDetailPage (`features/activities/components/ActivityDetailPage.tsx`)
Endpoint: `GET /activities/:id` (activity passed as prop from `ActivitiesFeature`)
Data displayed:
- `id`, `title`, `activityType`, `startDate`, `endDate`, `town`, `hostTown`, `locationVenue`, `notes`
- `status`, `isAttendanceLocked`, `attendanceLockedByName`
- `attendanceCount` → `members`, `guests`, `total`
- `report`, `reports[]` → `webViewLink`, `folderId`
- `changeHistory[]` — audit log entries
- `createdBy`, `createdAt`, `updatedAt`

### ActivityAttendanceRoster (`features/activities/components/ActivityAttendanceRoster.tsx`)
Endpoints:
- `GET /activities/:id/attendance` (via `useAttendanceQuery`)
- `GET /users` (via `useMembersQuery` with `townId`/`townIds`/`search`) — roster members
- `POST /activities/attendance` (record mutation)
- `PATCH /activities/:id/attendance/lock`, `PATCH /activities/:id/attendance/unlock`

Data displayed:
- Activity header: `title`, `town` → `name`, `code`, `startDate`, `endDate`, `status`, `notes`
- `isAttendanceLocked`, `lockedBy`, `attendanceLockedByName`
- Roster members: `id`, `fullName`, `phoneNumber`, `role`, `homeTown` → `name`, `avatarUrl`, `status` (PRESENT/ABSENT), `checkInTime`
- Guests: `guestInfo` → `fullName`, `phoneNumber`, `notes`, `status`, `checkInTime`
- `summary` → `totalPresent`, `membersPresent`, `guestsPresent`, turnout rate

### ActivityStatsOverview (`features/activities/components/ActivityStatsOverview.tsx`)
Endpoint: `GET /activities/stats` (data passed as prop)
Data displayed: activity stats KPIs (exact fields from `IActivityStats` — total, upcoming, completed, avg attendance, guests, type breakdown).

---

## Dashboard Components

### DashboardOverview (`features/dashboard/components/DashboardOverview.tsx`)
Endpoint: `GET /dashboard/overview` (via `useDashboardOverviewQuery`)
Query params: `townId`, `period`
Data displayed:
- `user` (`IAuthUser`) — `fullName`, `role` (greeting + Parish Pass)
- `activeTown` — `name`, `code` (town chip)
- All sub-fields passed to child cards (see below)

### DashboardHeroChartCard (`features/dashboard/components/DashboardHeroChartCard.tsx`)
Endpoint: `GET /dashboard/overview` (data passed as `trend` + `kpis` props)
Data displayed:
- `attendanceTrend[]` → `date`, `title`, `membersPresent`, `guestsPresent`, `turnoutRate`, `activityId` (bar chart + tooltip)
- `kpis.totalMembers`, `kpis.activeJrCount`, `kpis.averageAttendanceRate`, `kpis.totalGuestsReached`, `kpis.guestAttendanceRate` (KPI stack)

### QuotaProgressCard (`features/dashboard/components/QuotaProgressCard.tsx`)
Endpoint: `GET /dashboard/overview` (data passed as `kpis` prop)
Data displayed:
- `kpis.totalMembers` — quota target
- `kpis.activeJrCount` — active JR count + progress %

### ActivityBreakdownCard (`features/dashboard/components/ActivityBreakdownCard.tsx`)
Endpoint: `GET /dashboard/overview` (data passed as `distribution` prop)
Data displayed:
- `activityTypeDistribution[]` → `type`, `count` (segmented bar + category list)

### ParishPassCard (`features/dashboard/components/ParishPassCard.tsx`)
Endpoint: none directly (user + stats passed as props from `DashboardOverview`, which gets them from `GET /dashboard/overview` and auth context)
Data displayed:
- `user` → `fullName`, `role` — holder name + role title
- `activeTownName`, `activeTownCode` — pole name/code
- `totalMembers` (from `kpis.totalMembers`) — member code suffix

### UpcomingBirthdaysCard (`features/dashboard/components/UpcomingBirthdaysCard.tsx`)
Endpoint: `GET /dashboard/overview` (data passed as `birthdays` prop)
Data displayed per celebrant:
- `id`, `fullName`, `avatarUrl`, `phoneNumber`, `ageTurning`, `birthDay`, `daysUntil`, `isToday`, `homeTownName`

### RecentActivitiesListCard (`features/dashboard/components/RecentActivitiesListCard.tsx`)
Endpoint: `GET /dashboard/overview` (data passed as `activities` prop)
Data displayed per item:
- `id`, `title`, `startDate`, `activityType`, `totalPresent`, `isAttendanceLocked`, `turnoutRate`

### OperationalHealthGaugeCard (`features/dashboard/components/OperationalHealthGaugeCard.tsx`)
Endpoint: `GET /dashboard/overview` (data passed as `alerts` prop)
Data displayed:
- `operationalAlerts.pendingIntakesCount`, `unsealedAttendanceCount`, `missingReportsCount` (compliance score inputs)

---

## Notifications Components

### NotificationsFeature (`features/notifications/NotificationsFeature.tsx`)
Endpoints:
- `GET /notifications` (via `useNotificationsQuery`, params: `unreadOnly`, `limit`)
- `GET /notifications/unread-count` (via `useUnreadNotificationCountQuery`)
- `PATCH /notifications/:id/read` (mark read mutation)
- `PATCH /notifications/read-all` (mark all read mutation)

Data displayed:
- Header: `unreadCount` (number) — unread badge
- Per notification item:
  - `_id` (or `id`) — row key, mark-read target
  - `titleKey`, `titleParams?` — rendered title
  - `bodyKey`, `bodyParams?` — rendered body
  - `resource.entityType` — category badge/icon (ACTIVITY, ATTENDANCE, MEMBER, INTAKE, TOWN_TRANSFER, ACCESS, PASSWORD, SETUP)
  - `resource.townId` — town access check + town filter
  - `townId` — looked up against `availableTowns` → `name`
  - `action` — category fallback
  - `read` — unread indicator styling, mark-read button visibility
  - `createdAt` — relative time display
  - `level` (WARNING, ERROR, default) — icon/badge override
- `total` — "All (N)" tab count

---

## Drive Components

### DriveExplorerFeature (`features/drive/DriveExplorerFeature.tsx`)
Endpoints:
- `GET /drive/files` (via `useDriveFilesQuery`)
- `GET /drive/folders` (via `useDriveFoldersQuery`)
- `POST /drive/files` (upload mutation)
- `POST /drive/folders` (create folder mutation)
- `PATCH /drive/folders/:id` (rename mutation)
- `DELETE /drive/files/:id`, `DELETE /drive/folders/:id` (delete mutations)

Data displayed per file/folder item (`IDriveFileVaultItem`, `IDriveFolderOption`):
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
*(Note: drive DTOs were not directly read during exploration; confirm exact field names with backend.)*

---

## Transfer Components

### InitiateTransferModal (`features/transfers/components/InitiateTransferModal.tsx`)
Endpoints:
- `GET /towns` — destination town options (passed as prop)
- `POST /users/:userId/transfer` — submit transfer

Data displayed:
- Members: `id`, `fullName`, `phoneNumber`, `homeTownId`, `avatarUrl` (eligible members list)
- Towns: `id`, `name`, `code` (destination selector)
- Form: `toTownId`, `reason`

### TransferTownModal (`features/members/components/TransferTownModal.tsx`)
Endpoint: `POST /users/:userId/transfer` (mutation; member data passed as prop from `GET /users/:id`)
Data displayed: member `fullName`, current town (from `member.homeTown`).

---

## Registration / Intake Components

### IntakeLinksModal (`features/members/components/IntakeLinksModal.tsx`)
Endpoint: `GET /registration-links` (assumed; exact hook not located in client-core during exploration)
Data displayed: registration link `id`, `code`/`token`, `townId`, `expiresAt`, `maxUses`, `usedCount`, `isActive`, `createdAt` *(confirm exact field names with backend — `registration-link.interface.ts` was not fully read)*.

### IntakeReviewsTab (`features/members/components/IntakeReviewsTab.tsx`)
Endpoint: `POST /registration-links/review` (or similar intake review endpoint)
Data displayed: member intake info; submits `memberId`, `status` (`APPROVED`/`REJECTED`), `note?` *(confirm exact endpoint/shape with backend)*.

---

## Member CRUD Modals

### RegisterMemberModal (`features/members/components/RegisterMemberModal.tsx`)
Endpoint: `POST /users` (create mutation)
Data displayed: form fields only (no data fetched); submits `fullName`, `gender`, `dateOfBirth`, `integrationDate?`, `phoneNumber`, `email?`, `role`, `hasAppAccess`, `preferredLanguage?`, `avatar` (file).

### EditMemberModal (`features/members/components/EditMemberModal.tsx`)
Endpoint: `GET /users/:id` (member data passed as prop from detail page); `PATCH /users/:id` (update mutation)
Data displayed (from `member` prop): `fullName`, `gender`, `dateOfBirth`, `integrationDate`, `phoneNumber`, `email`, `role`, `avatarUrl`, `preferredLanguage`.

---

## Endpoints Defined but Not Called by Desktop

- `useRegisterPushTokenMutation` — no desktop caller found.
- `useInviteUserMutation` (POST /users/invite) — no desktop caller found (invite flow via `PATCH /users/:id/access` with `hasAppAccess: true` instead).
