   # Module Verification Checks

## Auth Module

### `login` — Universal login (email/phone + password)
1. **User exists** — `findByIdentifier(email/phone)`; fail `AUTH_INVALID_CREDENTIALS` if not found
2. **Account not revoked** — `user.account?.isAccessRevoked`; fail `AUTH_ACCOUNT_REVOKED`
3. **App access enabled** — `user.account?.hasAppAccess !== false`; fail `AUTH_NO_APP_ACCESS`
4. **Temp password check** — if `isTemporaryPassword && tempPasswordHash`:
   - Verify bcrypt hash; if match → check `tempPasswordExpiresAt` not expired (`AUTH_TEMP_PASSWORD_EXPIRED`)
   - Return `setupToken` (15min) + `requiresPasswordChange: true`
5. **Permanent password check** — if no temp match:
   - `passwordHash` must exist; fail `AUTH_INVALID_CREDENTIALS` if missing
   - Verify bcrypt hash; fail `AUTH_INVALID_CREDENTIALS` if mismatch
6. **Issue tokens** — access token (7d JWT) + refresh token (30d, stored in DB)

---

### `completeSetup` — Set permanent password after temp login
1. **User exists** — `findById(userId)`; fail `AUTH_USER_NOT_FOUND`
2. **Hash new password** — bcrypt (12 rounds), store in `passwordHash`
3. **Clear temp fields** — `tempPasswordHash`, `tempPasswordExpiresAt`, `isTemporaryPassword = false`
4. **Activate account** — `account.status = ACTIVE`
5. **Issue new tokens** — access + refresh tokens

---

### `refresh` — Rotate refresh token, issue new access token
1. **Token exists in DB** — lookup by SHA-256 hash; fail `AUTH_INVALID_TOKEN`
2. **Reuse detection** — if `isRevoked` true → revoke ALL user tokens, fail `AUTH_INVALID_TOKEN`
3. **Not expired** — `expiresAt > now`; fail `AUTH_REFRESH_TOKEN_EXPIRED`
4. **User valid** — `findById(userId)` + `account.isAccessRevoked` false; fail `AUTH_ACCOUNT_REVOKED`
5. **Rotate** — mark old revoked, create new refresh token (30d), issue new access token (7d)

---

### `logout` — Invalidate session
1. **Extract userId** — decode Bearer token (optional)
2. **Revoke provided refresh token** — hash lookup, set `isRevoked = true`
3. **Update user** — `lastLogoutAt = now`
4. **Revoke ALL refresh tokens** for user

---

### `forgotPassword` — Request reset code (anti-enumeration)
1. **Find user** — `findByIdentifier`; if not found → return generic success (no enumeration)
2. **Invalidate old tokens** — mark unused `PasswordResetToken` as used
3. **Generate OTP** — 6-digit numeric, bcrypt hash (10 rounds), 10min expiry
4. **Store reset record** — `codeHash`, `expiresAt`, `attempts: 0`
5. **Deliver** — WhatsApp (if phone) and/or Email (if email)

---

### `verifyResetCode` — Verify OTP, issue reset token
1. **User exists** — `findByIdentifier`; fail `AUTH_INVALID_VERIFICATION_CODE`
2. **Valid reset record** — unused, not expired, latest; fail `AUTH_INVALID_VERIFICATION_CODE`
3. **Attempts < 5** — increment attempts; if ≥5 → mark used, fail `AUTH_TOO_MANY_ATTEMPTS`
4. **Code matches** — bcrypt compare; fail `AUTH_INVALID_VERIFICATION_CODE`
5. **Issue reset token** — 32-byte hex, 15min expiry, store in reset record

---

### `resetPassword` — Finalize password reset
1. **Valid reset token** — unused, `resetTokenExpiresAt > now`; fail `AUTH_RESET_SESSION_INVALID`
2. **User exists** — `findById(resetRecord.userId)`; fail `AUTH_USER_NOT_FOUND`
3. **Hash new password** — bcrypt (12 rounds), store in `passwordHash`
4. **Clear temp fields** — `tempPasswordHash`, `tempPasswordExpiresAt`, `isTemporaryPassword = false`
5. **Activate account** — `account.status = ACTIVE`
6. **Revoke all sessions** — mark all refresh tokens revoked
7. **Mark reset token used**

---

### `changePassword` — Authenticated password change
1. **User exists with password** — `findById` + `passwordHash` exists; fail `AUTH_USER_NOT_FOUND`
2. **Current password matches** — bcrypt compare; fail `AUTH_CURRENT_PASSWORD_INCORRECT`
3. **Hash new password** — bcrypt (12 rounds), update `passwordHash`
4. **Notify** — send `PASSWORD_CHANGED` notification

---

---

## Notifications Module

### `createNotification` — Dispatch notification to targeted users
1. **Filter eligible recipients** — `hasAppAccess=true`, `isAccessRevoked≠true`, `status≠REVOKED`
2. **Target by userIds** — validate ObjectIds, filter invalid
3. **Target by roles** — match `role` in query
4. **Target by town** — resolve town codes/IDs; APs included globally when targeted
5. **Apply exclusions** — remove `excludeUserIds` from results
6. **Fallback to actor** — if 0 recipients after exclusions, include actor
7. **Return early if no recipients** — `deliveredCount: 0`
8. **Persist notifications** — `insertMany` with recipient, town, level, action, keys, resource
9. **Real-time delivery** — emit via WebSocket gateway per recipient
10. **Push delivery** — collect valid Expo tokens, send via PushNotificationService
11. **Prune invalid tokens** — on `DeviceNotRegistered`, pull from user's `pushTokens`

---

### `getUserNotifications` — Paginated notification list
1. **Validate pagination** — page ≥1, limit 1-50
2. **Filter by recipient** — `recipientId = userId`
3. **Optional unread filter** — `read=false`
4. **Sort by createdAt desc**
5. **Map to DTO** — include all fields, ISO date strings

---

### `getUnreadCount` — Badge counter
1. **Count documents** — `recipientId=userId` + `read=false`

---

### `markAsRead` — Single notification read
1. **Validate notificationId** — valid ObjectId; fail `BAD_REQUEST`
2. **Find & update** — `recipientId=userId`, set `read=true`, `readAt=now`
3. **Not found** — fail `NOTIFICATION_NOT_FOUND`
4. **Emit updated count** — WebSocket unread count event

---

### `markAllAsRead` — Bulk read
1. **Update many** — `recipientId=userId` + `read=false` → `read=true`, `readAt=now`
2. **Emit zero count** — WebSocket unread count = 0

---

### `registerPushToken` — Add device token
1. **Validate token format** — Expo push token pattern; fail `PUSH_TOKEN_INVALID`
2. **Deduplicate globally** — pull token from ANY user's `pushTokens`
3. **Add to current user** — `$push` with platform, deviceName, updatedAt

---

### `removePushToken` — Remove device token (logout)
1. **Pull token** — `$pull` from user's `pushTokens`

---

### `terminateUserSession` — Force disconnect (revoked access)
1. **Call gateway** — `terminateSession(userId, reason)`

---

---

## Activities Module

### `findAll` — List activities with filters, pagination, town scoping
1. **Validate pagination** — page ≥1, limit 1-100
2. **Resolve town scoping** — header/query townId → ObjectId; non-AP users scoped to homeTownId
3. **Build filters** — isDeleted=false, town/hostTown/includedTown, date range (year/month ≥2026), activityType, status (SCHEDULED/IN_PROGRESS/COMPLETED/CANCELLED computed from dates), search (title/notes regex)
4. **Query with populate** — townId, hostTownId, includedTownIds
5. **Aggregate attendance counts** — fetch attendance records, count present members/guests per activity

---

### `findStats` — Aggregate activity & attendance statistics
1. **Resolve town scoping** — same as findAll
2. **Build filters** — isDeleted=false, town scope, date range
3. **Count activities** — total, upcoming (SCHEDULED), completed (COMPUTED), by type
4. **Aggregate attendance** — total present, guests reached, avg attendance rate

---

### `findById` — Single activity detail
1. **Validate ObjectId** — fail `ACTIVITY_INVALID_ID`
2. **Find non-deleted** — `isDeleted: false`; fail `ACTIVITY_NOT_FOUND`
3. **Populate towns** — townId, hostTownId, includedTownIds
4. **Fetch attendance** — count present members/guests

---

### `validateActivityDate` — Date boundary guard
1. **Min year 2026** — `startDate.getUTCFullYear() >= 2026`; fail `ACTIVITY_MIN_YEAR`
2. **No past months** — startDate ≥ current month start; exception: 14-day grace window into previous month

---

### `create` — Create new activity
1. **Validate date** — `validateActivityDate(startDate)`
2. **End date ≥ start date** — default +3h if not provided; fail `ACTIVITY_END_DATE_BEFORE_START`
3. **Resolve townId** — required; fail `ACTIVITY_LOCATION_REQUIRED`
4. **Resolve hostTownId** — from dto, currentUser.homeTownId, or townId
5. **Resolve includedTownIds** — deduplicate, exclude hostTownId
6. **Compute status** — `determineStatus(startDate, endDate)`
7. **Persist** — createdBy = currentUser, isDeleted=false, empty changeHistory
8. **Notify** — ACTIVITY_CREATED to all involved towns

---

### `update` — Update activity with audit trail
1. **Validate ObjectId** — fail `ACTIVITY_INVALID_ID`
2. **Find non-deleted** — fail `ACTIVITY_NOT_FOUND`
3. **Block if COMPLETED** — computed status = COMPLETED; fail `ACTIVITY_ALREADY_COMPLETED`
4. **Detect changes** — startDate (re-validate), endDate, townId, status (CANCEL/REOPEN), title, activityType, notes, includedTownIds
5. **Validate date changes** — `validateActivityDate(newStartDate)`
6. **End date ≥ start date** — fail `ACTIVITY_END_DATE_BEFORE_START`
7. **Build changeHistory** — categorize: RESCHEDULED, LOCATION_CHANGED, STATUS_CHANGED, TYPE_CHANGED, PARTICIPANTS_CHANGED, DETAILS_CHANGED, CANCELLED, REOPENED
8. **Persist & notify** — action varies by change type (UPDATED/CANCELLED/RESCHEDULED/LOCATION_CHANGED/COMPLETED/REOPENED)

---

### `recordAttendance` — Record attendance with strict guards
1. **Find valid activity** — `findValidActivityById` (ObjectId valid, non-deleted)
2. **Lock guard** — `isAttendanceLocked`; fail `ACTIVITY_ALREADY_COMPLETED`
3. **Cancelled guard** — status = CANCELLED; fail
4. **Timing guard** — `now >= activity.startDate`; fail (no pre-recording)
5. **Validate attendees** — memberIds valid ObjectIds, no duplicates; guests require fullName
6. **Process items** — member: memberId, checkInTime, status; guest: guestInfo, checkInTime, status
7. **Upsert attendance** — create or replace attendanceDoc
8. **Auto-status** — if SCHEDULED → IN_PROGRESS
9. **Notify** — ATTENDANCE_RECORDED to town APs/PCs

---

### `getAttendance` — Retrieve attendance with member details
1. **Validate ObjectId** — fail `ACTIVITY_INVALID_ID`
2. **Find activity** — non-deleted, populated towns; fail `ACTIVITY_NOT_FOUND`
3. **Fetch attendance** — populate memberId details
4. **Return empty if none** — structured empty response
5. **Map attendees** — member details, guest info, checkInTime, status
6. **Include lock state** — isLocked, lockedAt, lockedBy, lockReason

---

### `delete` — Soft delete activity
1. **Validate ObjectId** — fail `ACTIVITY_INVALID_ID`
2. **Find non-deleted** — fail `ACTIVITY_NOT_FOUND`
3. **Set isDeleted=true** — persist
4. **Notify** — ACTIVITY_DELETED to involved towns

---

### `getMemberAttendanceHistory` — Member attendance analytics
1. **Validate memberId** — fail `MEMBER_INVALID_ID`
2. **Find member** — populate homeTownId; fail `MEMBER_NOT_FOUND`
3. **Find attendance docs** — filter by memberId, populate activity (non-deleted), towns
4. **Build history items** — status, isExternal (different town), dates, venue
5. **Compute metrics** — totalAttended, totalAbsent, hubActivitiesCount, hubAttendanceRate, externalVisitsCount, visitedHubs
6. **Calculate streaks** — consecutiveAttended, consecutiveMissed (newest first)
7. **Engagement level** — NEW / NEEDS_FOLLOW_UP / COMMITTED / OCCASIONAL / IRREGULAR based on recent 5 gatherings

---

### `lockAttendance` — Finalize & lock attendance (AP/PC)
1. **Find valid activity** — fail if not found
2. **Role guard** — AP or PC only; fail `FORBIDDEN`
3. **Status guard** — not CANCELLED, not SCHEDULED; fail
4. **Lock activity** — isAttendanceLocked=true, lockedAt/by/name
5. **Lock attendance doc** — isLocked=true, lockedAt/by, lockReason
6. **Notify** — ATTENDANCE_LOCKED to town APs/PCs

---

### `unlockAttendance` — Unlock attendance (AP only)
1. **Find valid activity** — fail if not found
2. **Strict AP guard** — AP only; fail `FORBIDDEN`
3. **Unlock activity** — isAttendanceLocked=false, clear lock fields
4. **Add to changeHistory** — STATUS_CHANGED
5. **Unlock attendance doc** — isLocked=false, clear lock fields
6. **Notify** — ATTENDANCE_UNLOCKED to town APs/PCs

---

### `uploadReports` — Upload activity reports (AP/PC, post-activity only)
1. **Find valid activity** — fail if not found
2. **Timing guard** — `now >= endDate` AND computed status = COMPLETED; fail `ACTIVITY_ALREADY_COMPLETED`
3. **Role guard** — AP or PC; fail `FORBIDDEN`
4. **Files required** — at least one valid file; fail `ACTIVITY_REPORTS_REQUIRED`
5. **Upload to Drive** — sanitized filename, folderId optional
6. **Persist reports** — append to reports array, update single report
7. **Notify** — REPORT_UPLOADED to town APs/PCs

---

### `deleteReport` — Delete report(s) (AP only)
1. **Find valid activity** — fail if not found
2. **AP guard** — AP only; fail `FORBIDDEN`
3. **Delete from Drive** — specific fileId or all reports
4. **Update activity** — filter reports array, update single report
5. **Notify** — REPORT_DELETED to town APs/PCs

---

### `uploadStandaloneDriveFiles` — Upload files to Drive (AP/PC)
1. **Role guard** — AP or PC; fail `FORBIDDEN`
2. **Files required** — fail `ACTIVITY_FILES_REQUIRED`
3. **Upload to Drive** — sanitized filename
4. **Notify** — DRIVE_FILE_UPLOADED to user's town APs/PCs

---

### `deleteDriveFile` — Delete Drive file (AP/PC)
1. **Role guard** — AP or PC; fail `FORBIDDEN`
2. **Check activity linkage** — if linked, remove from activity reports
3. **Delete from Drive** — fileId
4. **Notify** — REPORT_DELETED or DRIVE_FILE_DELETED

---

### `createDriveFolder` / `renameDriveFolder` / `deleteDriveFolder` — Drive folder ops
1. **Name validation** — non-empty; fail `ACTIVITY_FOLDER_NAME_EMPTY`
2. **Drive operation** — create/rename/delete folder
3. **Notify (delete)** — DRIVE_FOLDER_DELETED to town APs/PCs

---

---

## Registration Links Module

### `createLink` — Generate expiring registration link
1. **Determine target town** — AP: dto.homeTownId; PC: currentUser.homeTownId; fail `INTAKE_TARGET_TOWN_REQUIRED` if none
2. **Resolve town** — ObjectId or code; fail `TOWN_NOT_FOUND`
3. **Validate expiration** — dto.expiresAt > now; fail `INTAKE_EXPIRATION_INVALID`; default 72h
4. **Generate secure token** — 12-char base64url (9 random bytes)
5. **Title** — dto.title or auto: `{TownName} Intake ({tokenPrefix})`
6. **Persist link** — token, title, homeTownId, createdBy, expiresAt, isActive=true, usageCount=0, maxUses
7. **Return** — populated link with town details

---

### `getLinks` — List links (AP: all/filtered; PC: own town)
1. **Build filter** — AP: optional townId; PC: forced to homeTownId
2. **Query** — populate homeTownId, sort by createdAt desc
3. **Map** — include town, usage stats, expiry

---

### `deactivateLink` — Deactivate link immediately
1. **Find link** — fail `INTAKE_LINK_NOT_FOUND`
2. **Role guard** — PC cannot deactivate other towns' links; fail `FORBIDDEN`
3. **Deactivate** — isActive=false, persist
4. **Notify** — SYSTEM_ANNOUNCEMENT to town APs/PCs

---

### `getPublicLinkInfo` — Public token validation & metadata
1. **Find by token** — fail `INTAKE_LINK_NOT_FOUND`
2. **Check validity** — isExpired = now > expiresAt OR !isActive OR usageCount >= maxUses
3. **Fetch all towns** — for dropdown in public form
4. **Return** — token, title, town, availableTowns, expiresAt, isExpired, isActive, customMessage

---

### `publicSubmitMember` — Public member registration via link
1. **Find link by token** — fail `INTAKE_LINK_NOT_FOUND`
2. **Validity guards** — !isActive → `INTAKE_LINK_INVALID`; expired → `INTAKE_LINK_EXPIRED`; maxUses exceeded → `INTAKE_LINK_USAGE_EXCEEDED`
3. **Sanitize phone** — fail if invalid
4. **Phone uniqueness** — existing user:
   - intakeStatus=PENDING_REVIEW → `INTAKE_ALREADY_REVIEWED`
   - otherwise → `MEMBER_ALREADY_EXISTS`
5. **Email uniqueness** — same logic as phone
6. **Age validation** — must be JR eligible (18-30); fail `MEMBER_AGE_INELIGIBLE`
7. **Avatar** — upload file or generate default (gender-based)
8. **Resolve town** — dto.homeTownId overrides link default; validate town exists
9. **Create member** — intakeStatus=PENDING_REVIEW, hasAppAccess=false, account.status=PENDING_ACTIVATION, registrationLinkId=link._id
10. **Increment usage** — link.usageCount++
11. **Notify** — MEMBER_INTAKE_SUBMITTED to town APs/PCs
12. **Return** — referenceCode (JRS-{last6}), fullName, memberId, success message

---

### `getPendingReviewMembers` — List pending intake submissions
1. **Filter** — intakeStatus=PENDING_REVIEW
2. **Town scoping** — AP: optional townId; PC: homeTownId
3. **Query** — populate homeTownId, sort by createdAt desc
4. **Map** — return IUser[]

---

### `reviewMember` — Approve or reject pending member
1. **Find member** — fail `MEMBER_NOT_FOUND`
2. **Status guard** — intakeStatus must be PENDING_REVIEW; fail `INTAKE_INVALID_STATUS`
3. **Role guard** — PC only own town; fail `FORBIDDEN`
4. **APPROVE path:**
   - intakeStatus=APPROVED
   - Update fields if provided: fullName, phone (unique check), email (unique check), gender, dateOfBirth (re-validate age), homeTownId (PC cannot move to other town), grantAppAccess
   - Persist, populate
   - Notify — MEMBER_INTAKE_APPROVED to member + town APs/PCs
5. **REJECT path:**
   - intakeStatus=REJECTED
   - Append rejection reason to intakeNote
   - Persist
   - WhatsApp rejection message to member (if phone)
   - Notify — MEMBER_INTAKE_REJECTED to town APs/PCs
6. **Return** — success, message, member

---

---

## Dashboard Module

### `getOverview` — Executive dashboard metrics
1. **Resolve town scoping** — AP: optional params.townId; PC: userHomeTownId; null = national
2. **Resolve townId** — ObjectId or code → `resolveTownObjectId`
3. **Compute date range** — period (month/quarter/year) + year/month params; UTC boundaries
4. **Build user filter** — `account.isAccessRevoked ≠ true` + optional townId
5. **Build activity filter** — `isDeleted=false`, `startDate` in range, town match via `$or` (hostTownId/townId/includedTownIds)
6. **Parallel queries (11 counts/finds)** — totalMembers, activeJr, activePc, usersForDemographics, periodActivities, allUpcoming, completedHistory, pendingIntakes, unsealedAttendance, missingReports, birthdays
7. **Aggregate attendance for completed** — map attendance by activityId, compute membersPresent/guestsPresent/turnoutRate per activity
8. **Attendance trend** — reverse chronological, slice last 5, compute averageAttendanceRate & guestAttendanceRate
9. **Activity counts** — upcoming vs completed in period, type distribution with percentages
10. **Upcoming spotlight** — nearest future activity, compute days/hours until, isToday flag
11. **Demographics** — gender counts/percentages, age brackets (18-21, 22-25, 26-30, 30+)
12. **Recent transfers** — users with transferHistory in scope, last 4, resolve town names
13. **Operational alerts** — pendingIntakesCount, unsealedAttendanceCount, missingReportsCount
14. **Return structured DTO** — KPIs, trend, spotlight, demographics, typeDist, birthdays, recentActivities, alerts, transfers

---

## Health Module

### `check` — Health check endpoint
1. **Public access** — no auth required (`@Public()`)
2. **Database ping** — `MongooseHealthIndicator.pingCheck('database')`
3. **Return** — Terminus health check result (status: ok/error, details)

---

### `testSentry` — Sentry diagnostic
1. **Public access** — no auth required (`@Public()`)
2. **Throw error** — `throw new Error('LRC JRS Sentry Diagnostic Verification Error (Backend Test)')`
3. **Purpose** — verify Sentry error tracking integration

---

## Users Module

### `createMember` — Register new member (leader-initiated)
1. **Resolve target town** — dto.homeTownId || activeTownId || currentUser.homeTownId; fail `TOWN_NOT_FOUND`
2. **Sanitize phone** — `PhoneSanitizer.toInternationalDigits`; fail if invalid
3. **Phone uniqueness** — fail `MEMBER_ALREADY_EXISTS`
4. **Email uniqueness** (if provided) — normalize; fail `MEMBER_ALREADY_EXISTS`
5. **Age eligibility** — JR (18-30) for MEMBER/PC; AP >30; fail `MEMBER_AGE_INELIGIBLE`
6. **PC quota** — max 2 active PCs per town; fail if exceeded
7. **Generate temp password** (if hasAppAccess) — 48h expiry, store hash, isTemporaryPassword=true
8. **WhatsApp verification** — check contact exists
9. **Avatar** — upload file or generate default (gender-based)
10. **Persist user** — intakeStatus=PENDING_ACTIVATION or MUST_CHANGE_PASSWORD, registrationLinkId optional
11. **Update town PC count** — if PC role
12. **Dispatch credentials** — WhatsApp + Email (fire-and-forget)
13. **Notify** — MEMBER_REGISTERED to town APs/PCs

---

### `updateMember` — Update member profile
1. **Find member** — fail `MEMBER_NOT_FOUND`
2. **Phone uniqueness** (if changed) — sanitize, check conflict; fail `MEMBER_ALREADY_EXISTS`
3. **Email uniqueness** (if changed) — normalize, check conflict; fail `MEMBER_ALREADY_EXISTS`
4. **Age re-validation** (if DOB changed) — same JR/AP rules
5. **PC quota** (if becoming PC) — max 2; fail
6. **Update fields** — fullName, phone, email, role, isActivePC, hasAppAccess, gender, integrationDate
7. **Avatar update** — file upload or regenerate on gender change
8. **Persist & update town PC count**
9. **Notify** — MEMBER_UPDATED if sensitive change or edited by leader

---

### `updateAccess` — Manage app access / revocation / resend invite
1. **Find member** — fail `MEMBER_NOT_FOUND`
2. **Grant access** (hasAppAccess: true→false) — generate temp password, status=MUST_CHANGE_PASSWORD, dispatch credentials
3. **Revoke access** (isAccessRevoked: false→true) — terminate session, status=REVOKED, notify member + broadcast
4. **Resend invite** — new temp password (48h), status=MUST_CHANGE_PASSWORD, dispatch
5. **Update allowedReadTownIds**
6. **Notify** — ACCESS_GRANTED / ACCESS_REVOKED / TOWN_SCOPE_UPDATED

---

### `deleteMember` — Deactivate member (AP only)
1. **Role guard** — AP only; fail `FORBIDDEN`
2. **Find member** — fail `MEMBER_NOT_FOUND`
3. **Delete user** — `findByIdAndDelete`
4. **Update town PC count**
5. **Notify** — MEMBER_DELETED to town APs/PCs

---

### `transferMember` — Move member between towns
1. **Validate IDs** — userId, toTownId ObjectIds; fail `MEMBER_INVALID_ID` / `TOWN_INVALID_ID`
2. **Find member & dest town** — fail `MEMBER_NOT_FOUND` / `TOWN_NOT_FOUND`
3. **Authorization** — AP: any; PC: only from their town; fail `FORBIDDEN`
4. **Prevent self-transfer** — same town; fail
5. **Record transfer history** — fromTown, toTown, transferredAt, by, reason
6. **Reset PC status** — if was PC, demote to MEMBER, isActivePC=false
7. **Update homeTownId** — persist
8. **Notify** — TOWN_TRANSFER to member + town APs/PCs

---

### `changeTownPc` — Transition PC leadership
1. **Authorization** — AP or current town PC; fail `FORBIDDEN`
2. **New PC candidate** — exists, age eligible (18-30); fail `MEMBER_AGE_INELIGIBLE`
3. **Outgoing PC** (if specified) — not same as new; exists; demote to MEMBER, isActivePC=false
4. **Outgoing disposition** — revoke_access (revoke, disable app) OR keep member with app access
5. **PC quota** — max 2 active; fail if exceeded
6. **Promote new PC** — role=PC, isActivePC=true, homeTownId=town, ensure app access (gen temp pwd if needed)
7. **Notify** — new PC, outgoing PC, town broadcast

---

### `getMemberAttendanceHistory` — Member attendance analytics
1. **Validate memberId** — fail `MEMBER_INVALID_ID`
2. **Find member** — populate homeTownId; fail `MEMBER_NOT_FOUND`
3. **Find attendance docs** — filter by memberId, populate activity (non-deleted), towns
4. **Build history items** — status, isExternal (different town), dates, venue
5. **Compute metrics** — totalAttended, totalAbsent, hubActivitiesCount, hubAttendanceRate, externalVisitsCount, visitedHubs
6. **Calculate streaks** — consecutiveAttended, consecutiveMissed (newest first)
7. **Engagement level** — NEW / NEEDS_FOLLOW_UP / COMMITTED / OCCASIONAL / IRREGULAR based on recent 5 gatherings

---

## Birthday Reminder Service

### `processBirthdayReminders` — Daily cron (08:00 UTC)
1. **Fetch active users** — `dateOfBirth` exists, `isAccessRevoked≠true`, populate homeTownId
2. **Parse DOB** — handle YYYY-MM-DD or ISO format
3. **Day-of milestone** — birthMonth===todayMonth AND birthDay===todayDay:
   - Compute ageTurning
   - Notify town APs/PCs — MEMBER_BIRTHDAY_TODAY
4. **7-day milestone** — birthMonth===in7DaysMonth AND birthDay===in7DaysDay:
   - Compute ageTurning, formattedDate
   - Notify town APs/PCs — MEMBER_BIRTHDAY_UPCOMING_7D
5. **Return counts** — reminders7d, remindersToday

---

### `getUpcomingBirthdays` — Query upcoming birthdays
1. **Resolve scope** — townObjectId optional, targetMonth optional (default current)
2. **Fetch users** — dateOfBirth exists, not revoked, optional town filter
3. **Filter by month** — birthMonth === targetMonth
4. **Build items** — id, fullName, avatarUrl, dateOfBirth, birthMonth, birthDay, ageTurning, isToday, daysUntil, phoneNumber, homeTownName
5. **Sort** — today first, then upcoming (daysUntil>0 asc), then past (daysUntil<0 by day)
6. **Return** — upcomingBirthdays[], hasBirthdayToday, todayCelebrants[]

---

## Towns Module

### `findAll` — List all towns
1. **Query** — all towns, sort by name asc
2. **Map** — id, name, code, activePcCount, createdAt, updatedAt

---

### `findById` — Single town
1. **Find by ID** — return TownDocument or null

---

*Other modules to be added as needed.*