# Auth Verification Patterns

Recurring verification patterns across AuthService methods.

---

## 1. User Existence Guard
**Methods:** `login`, `completeSetup`, `refresh`, `logout`, `forgotPassword`, `verifyResetCode`, `resetPassword`, `changePassword`
- Every method starts with `findById` or `findByIdentifier`
- Null check → throw `UnauthorizedAppException` / `BadRequestAppException`

---

## 2. Account Status Gate
**Methods:** `login`, `refresh`, `logout`, `updateAccess`
- `isAccessRevoked` → `ForbiddenAppException(AUTH_ACCOUNT_REVOKED)`
- `hasAppAccess === false` → `ForbiddenAppException(AUTH_NO_APP_ACCESS)`

---

## 3. Password/Hash Verification (bcrypt)
**Methods:** `login` (temp + permanent), `verifyResetCode`, `resetPassword`, `changePassword`, `refresh` (token hash)
- All password/token comparisons use `bcrypt.compare()`
- Salt rounds: 12 (passwords), 10 (OTP/tokens)

---

## 4. Token Lifecycle: Generate → Store Hash → Validate → Rotate/Revoke
**Methods:**
- `login` — generate refresh token, store hash
- `refresh` — validate hash, rotate (revoke old, create new)
- `logout` — revoke provided + all user tokens
- `forgotPassword` — generate OTP, store hash (10min)
- `verifyResetCode` — validate OTP hash, issue reset token (15min)
- `resetPassword` — validate reset token, revoke all sessions

---

## 5. Expiry Enforcement
**Methods:** All token methods
- Refresh token: 30 days
- Access token: 7 days (JWT)
- Temporary password: 48 hours
- OTP code: 10 minutes
- Reset token: 15 minutes
- Setup token: 15 minutes
- All checked via `expiresAt > new Date()`

---

## 6. Cascade Session Revocation
**Methods:** `resetPassword`, `logout`, `updateAccess` (revoke), `refresh` (reuse detected)
- All revoke **every** refresh token for the user
- Forces re-login on all devices

---

## 7. Two-Factor Credential Flow
**Methods:** `login` → `completeSetup`, `forgotPassword` → `verifyResetCode` → `resetPassword`
- **Temp password flow:** Login with temp → `requiresPasswordChange` + `setupToken` → `completeSetup`
- **Reset flow:** Request OTP → verify OTP → get reset token → `resetPassword`

---

## 8. Account Status Transitions
**Methods:** `login`, `completeSetup`, `updateAccess`, `resetPassword`, `createMember` (UsersService)
- `PENDING_ACTIVATION` → `MUST_CHANGE_PASSWORD` → `ACTIVE` → `REVOKED`
- Status drives UI flow and access control

---

## 9. Notification on State Change
**Methods:** `completeSetup`, `resetPassword`, `changePassword`, `updateAccess`, `createNotification` (Notifications)
- `PASSWORD_CHANGED` — after password mutations
- `ACCESS_GRANTED` — after enabling app access
- `ACCESS_REVOKED` — after revoking access (immediate session termination)
- `MEMBER_REGISTERED`, `MEMBER_UPDATED`, `MEMBER_DELETED` — user lifecycle

---

## 10. Token Validation & Deduplication
**Methods:** `registerPushToken`, `createNotification` (pruning)
- **Format validation** — token pattern check
- **Global deduplication** — pull token from ALL users before adding to current user
- **Automatic pruning** — on `DeviceNotRegistered` error, remove invalid tokens from DB

---

## 11. Optimistic Read Receipts
**Methods:** `markAsRead`, `markAllAsRead`, `getUnreadCount`
- `markAsRead` — single doc find+update, emit updated count
- `markAllAsRead` — bulk updateMany, emit zero count
- `getUnreadCount` — direct countDocuments, no caching
- Real-time badge sync via WebSocket on every mutation

---

*Add recurring patterns from other modules below.*

---

## Activities Module Patterns

## 12. Resource Existence Guard + Soft Delete Filter
**Methods:** `findById`, `create`, `update`, `recordAttendance`, `getAttendance`, `delete`, `lockAttendance`, `unlockAttendance`, `uploadReports`, `deleteReport`, `findValidActivityById` (private)
- Every mutating method starts with `findValidActivityById` or equivalent
- Query includes `isDeleted: false` — soft-deleted resources excluded
- Validates ObjectId format first → `BAD_REQUEST` / `ACTIVITY_INVALID_ID`
- Not found → `NOT_FOUND` / `ACTIVITY_NOT_FOUND`

---

## 13. Town Scoping Resolution
**Methods:** `findAll`, `findStats`, `create`, `update`, `recordAttendance`, `getAttendance`, `delete`, `getMemberAttendanceHistory`, `lockAttendance`, `unlockAttendance`, `uploadReports`, `deleteReport`, `uploadStandaloneDriveFiles`, `deleteDriveFile`
- **Header/query priority** — `xTownId` / `townId` param overrides user scope
- **Role-based fallback** — non-AP users auto-scoped to `homeTownId`
- **AP global access** — no town filter when AP
- **Multi-town matching** — `$or` across `hostTownId`, `townId`, `includedTownIds`

---

## 14. Computed Status from Dates
**Methods:** `findAll`, `findStats`, `findById`, `create`, `update`, `recordAttendance`, `uploadReports`, `determineStatus` (public helper)
- Status derived from `startDate`/`endDate` vs `now`: SCHEDULED / IN_PROGRESS / COMPLETED
- `CANCELLED` is explicit override, not computed
- Used for filtering, display, and business rule guards

---

## 15. Date Boundary Validation
**Methods:** `validateActivityDate`, `create`, `update` (startDate change)
- **Min year** — activities ≥ 2026 (`ACTIVITY_MIN_YEAR`)
- **No past months** — startDate ≥ current month start
- **Grace window** — 14 days into previous month allowed
- Reusable validator called from multiple entry points

---

## 16. End Date ≥ Start Date Guard
**Methods:** `create`, `update` (startDate/endDate changes)
- Fail `ACTIVITY_END_DATE_BEFORE_START` if `endDate < startDate`
- Default endDate = startDate + 3h if not provided

---

## 17. Role-Based Authorization Matrix
**Methods:** `update`, `recordAttendance`, `lockAttendance`, `unlockAttendance`, `uploadReports`, `deleteReport`, `uploadStandaloneDriveFiles`, `deleteDriveFile`, `deleteDriveFolder`
- **AP** — all operations, all towns
- **PC** — create/update/record/lock/uploadReports/deleteReport/uploadStandalone/deleteDriveFile in scoped town
- **Member** — read-only (findAll, findStats, findById, getAttendance, getMemberAttendanceHistory)
- Explicit `ForbiddenAppException(FORBIDDEN)` on violation

---

## 18. State Transition Guards (Activity Lifecycle)
**Methods:** `update`, `recordAttendance`, `lockAttendance`, `unlockAttendance`, `uploadReports`
- **COMPLETED** — immutable (block updates, attendance, reports)
- **CANCELLED** — block attendance, lock, reports; allow reopen via status change
- **SCHEDULED** — allow updates; block attendance recording (timing guard), lock, reports
- **IN_PROGRESS** — allow attendance recording, lock; auto-transition from SCHEDULED on first attendance

---

## 19. Timing Guard: No Pre-Activity Actions
**Methods:** `recordAttendance`, `uploadReports`
- `recordAttendance` — `now >= startDate` required (no early check-in)
- `uploadReports` — `now >= endDate` AND status=COMPLETED required (post-activity only)

---

## 20. Audit Trail with Change Classification
**Methods:** `update`, `unlockAttendance`
- Detect field-level changes: date, location, status, type, participants, details
- Classify: RESCHEDULED, LOCATION_CHANGED, STATUS_CHANGED, TYPE_CHANGED, PARTICIPANTS_CHANGED, DETAILS_CHANGED, CANCELLED, REOPENED
- Store: changeType, changedBy, changedByName, changedAt, previousValues, newValues, reason
- Drives notification action/level/content

---

## 21. Notification on Every State Mutation
**Methods:** `create`, `update`, `recordAttendance`, `delete`, `lockAttendance`, `unlockAttendance`, `uploadReports`, `deleteReport`, `uploadStandaloneDriveFiles`, `deleteDriveFile`, `deleteDriveFolder`
- Every write operation → `notificationsService.createNotification`
- Target: involved towns (`townId` + `includedTownIds`), roles (AP/PC), exclude actor
- Action/level/keys vary by operation type
- Fire-and-forget (`.catch` logged, doesn't block response)

---

## 22. Attendance Lock/Unlock Protocol
**Methods:** `recordAttendance`, `getAttendance`, `lockAttendance`, `unlockAttendance`
- **Lock** — sets `isAttendanceLocked=true` on both Activity and Attendance doc
- **Unlock** — AP only, clears lock fields, adds to changeHistory
- **Read reflects lock** — `getAttendance` returns `isLocked`, `lockedAt`, `lockedBy`, `lockReason`
- **Write blocked when locked** — `recordAttendance` checks `isAttendanceLocked`

---

## 23. Member Attendance Analytics Pipeline
**Methods:** `getMemberAttendanceHistory`
- **External visit detection** — activity town ≠ member homeTownId
- **Hub attendance rate** — attended / total activities in home town (past only)
- **Streak calculation** — consecutive PRESENT/ABSENT from newest first
- **Engagement classification** — NEW / NEEDS_FOLLOW_UP / COMMITTED / OCCASIONAL / IRREGULAR based on recent 5 gatherings + streak

---

*Add recurring patterns from other modules below.*

---

## Registration Links Module Patterns

## 24. Expiring Token with Usage Limits
**Methods:** `createLink`, `getPublicLinkInfo`, `publicSubmitMember`
- **Token generation** — crypto.randomBytes (9 bytes → 12-char base64url)
- **Expiry** — `expiresAt` timestamp; checked on every public access
- **Usage cap** — `maxUses` optional; `usageCount` incremented on submit
- **Validity composite** — `isExpired = now > expiresAt || !isActive || usageCount >= maxUses`

---

## 25. Public → Private Workflow Bridge
**Methods:** `publicSubmitMember` → `reviewMember`
- **Public submission** — creates user with `intakeStatus=PENDING_REVIEW`, `hasAppAccess=false`
- **Private review** — AP/PC approves (→ APPROVED, optional app access) or rejects (→ REJECTED)
- **Status machine** — PENDING_REVIEW → APPROVED | REJECTED (terminal)
- **No direct public approval** — requires leader action

---

## 26. Intake Status Machine
**Methods:** `publicSubmitMember`, `getPendingReviewMembers`, `reviewMember`
- **PENDING_REVIEW** — initial, editable by leader, visible in review queue
- **APPROVED** — member active, leader may grant app access
- **REJECTED** — terminal, WhatsApp notification sent with reason
- **Guards** — `reviewMember` validates current status = PENDING_REVIEW

---

## 27. Conditional App Access Grant
**Methods:** `reviewMember` (APPROVE path), `publicSubmitMember`
- **Default: no access** — `publicSubmitMember` sets `hasAppAccess=false`
- **Explicit opt-in** — leader must set `grantAppAccess=true` during approval
- **Separate from approval** — can approve without granting app access

---

## 28. Dual Uniqueness Check (Phone + Email)
**Methods:** `publicSubmitMember`, `reviewMember` (APPROVE with phone/email change)
- **Phone** — sanitize → check `userModel.findOne({ phoneNumber })`
- **Email** — normalize → check `userModel.findOne({ email })`
- **Intake-aware conflict** — existing user with `intakeStatus=PENDING_REVIEW` → `INTAKE_ALREADY_REVIEWED`; otherwise → `MEMBER_ALREADY_EXISTS`
- **Self-exclusion on update** — `reviewMember` excludes current memberId from uniqueness check

---

## 29. Age Eligibility Gate (JR Only)
**Methods:** `publicSubmitMember`, `reviewMember` (dateOfBirth change)
- **JR range** — 18-30 years (`isJrAgeEligible`, `JR_AGE_RANGE`)
- **Public** — hard fail if not eligible
- **Review** — re-validates if dateOfBirth changed by leader

---

## 30. Town Scoping: AP Global / PC Local
**Methods:** `createLink`, `getLinks`, `deactivateLink`, `getPendingReviewMembers`, `reviewMember`
- **AP** — optional `townId` param; can target any town
- **PC** — forced to `homeTownId`; cannot create/review/deactivate for other towns
- **Resolution** — ObjectId or code → ObjectId via `townModel`

---

## 31. Notification on Every Intake Transition
**Methods:** `deactivateLink`, `publicSubmitMember`, `reviewMember` (APPROVE/REJECT)
- **Link deactivated** — SYSTEM_ANNOUNCEMENT to town APs/PCs
- **Submission** — MEMBER_INTAKE_SUBMITTED to town APs/PCs
- **Approved** — MEMBER_INTAKE_APPROVED to member + town APs/PCs
- **Rejected** — WhatsApp to member + MEMBER_INTAKE_REJECTED to town APs/PCs
- **Fire-and-forget** — `.catch` logged, non-blocking

---

## 32. Reference Code Generation
**Methods:** `publicSubmitMember`
- **Format** — `JRS-{last6charsOfObjectId}` (uppercase)
- **Generated on submit** — after member saved, before response
- **Human-readable** — short, memorable for applicants

---

*Add recurring patterns from other modules below.*

---

## Dashboard Module Patterns

## 33. Member Attendance Analytics (Reused Pattern)
**Methods:** `getMemberAttendanceHistory` (Users), `getOverview` (Dashboard)
- **External visit detection** — activity town ≠ homeTownId
- **Hub attendance rate** — attended / total past activities in home town
- **Streak calc** — consecutive PRESENT/ABSENT from newest
- **Engagement tier** — NEW / NEEDS_FOLLOW_UP / COMMITTED / OCCASIONAL / IRREGULAR

---

## 34. Flexible Date Range Resolution
**Methods:** `getOverview` (Dashboard), `computeDateRange` (Dashboard), `findAll`/`findStats` (Activities)
- **Period presets** — month/quarter/year with UTC boundaries
- **Param override** — year/month params for historical views
- **Default to current** — if no params, use now

---

---

## Users Module Patterns

## 35. Leader-Initiated Member Creation
**Methods:** `createMember`, `updateAccess` (grant), `reviewMember` (approve)
- **Town resolution** — dto > activeTown > currentUser.homeTownId
- **Phone/email sanitization + uniqueness** — same dual check pattern
- **Age gate** — JR 18-30, AP >30 (shared with registration links)
- **PC quota** — max 2 active per town
- **Temp password generation** — 48h expiry, stored as hash, triggers MUST_CHANGE_PASSWORD
- **Credential dispatch** — WhatsApp + Email (fire-and-forget)
- **Account status machine** — PENDING_ACTIVATION → MUST_CHANGE_PASSWORD → ACTIVE

---

## 36. Access Control State Machine
**Methods:** `updateAccess`, `reviewMember` (approve with grantAppAccess)
- **Grant** (false→true) — temp password, status=MUST_CHANGE_PASSWORD, dispatch
- **Revoke** (false→true) — terminate session, status=REVOKED, notify member + broadcast
- **Resend** — new temp password, status=MUST_CHANGE_PASSWORD, dispatch
- **Cascade session revoke** on revocation (shared with Auth)

---

## 37. Town Transfer with History & PC Reset
**Methods:** `transferMember`, `changeTownPc` (outgoing PC demotion)
- **AP/PC authorization** — AP: any; PC: only from their town
- **Transfer record** — fromTownId, toTownId, transferredAt, transferredBy, reason
- **PC demotion** — if transferring PC: role=MEMBER, isActivePC=false
- **History append** — `user.transferHistory.push(record)`
- **Notification chain** — member + dest town APs/PCs

---

---

## Birthday Reminder Patterns

## 38. Scheduled Milestone Processing
**Methods:** `processBirthdayReminders` (cron), `getUpcomingBirthdays` (query)
- **Cron trigger** — daily 08:00 UTC via `@Cron('0 8 * * *')`
- **Reference date injection** — testable via parameter (default `new Date()`)
- **DOB parsing** — flexible (YYYY-MM-DD or ISO)
- **Two milestones** — day-of AND 7-day-ahead
- **Age calculation** — referenceYear - birthYear
- **Town-scoped notification** — APs/PCs of member's homeTownId

---

---

## Towns Module Patterns

## 39. Simple Read-Only Resource Access
**Methods:** `findAll`, `findById`
- **No auth guards** — called from authorized controllers
- **No mutations** — pure read operations
- **Optional populate** — `findById` returns raw document

---

*Add recurring patterns from other modules below.*

---

## Global Cross-Module Patterns

These patterns appear consistently across 3+ modules:

## G1. Resource Existence Guard + ID Validation
**Modules:** Auth (User), Activities (Activity), Registration Links (Link), Users (Member), Towns (Town)
- **Validate ID format first** — ObjectId check → `BAD_REQUEST` / `*_INVALID_ID`
- **Fetch with soft-delete filter** — `isDeleted: false` where applicable (Activities)
- **Null check → `NOT_FOUND` / `*_NOT_FOUND`** — consistent error codes per resource
- **Private helper pattern** — `findValidActivityById`, `findByIdentifier`, `findById` reused internally

---

## G2. Town Scoping Resolution (AP Global / PC Local)
**Modules:** Activities, Registration Links, Users, Dashboard
- **Priority order** — explicit param (`townId`/`xTownId`) > role fallback (`homeTownId`) > none (AP national)
- **Resolution** — ObjectId or code → ObjectId via `townModel.findOne({ code })`
- **Multi-town matching** — `$or` across `hostTownId`, `townId`, `includedTownIds` (Activities)
- **PC restriction** — forced to `homeTownId`; cannot operate on other towns

---

## G3. Notification on Every State Mutation
**Modules:** Auth, Activities, Registration Links, Users, Dashboard (via Users)
- **Trigger** — every create/update/delete/status-change operation
- **Target** — involved towns + roles (AP/PC) + exclude actor
- **Delivery** — fire-and-forget (`.catch` logged, non-blocking)
- **Action/level/keys** — vary by operation type (CREATED/UPDATED/DELETED/APPROVED/REJECTED/etc.)

---

## G4. Role-Based Authorization Matrix (AP / PC / Member)
**Modules:** Activities, Registration Links, Users
- **AP** — all operations, all towns, no scoping
- **PC** — scoped to `homeTownId`; create/read/update/delete within town
- **Member** — read-only (list, detail, own history)
- **Explicit guard** — `ForbiddenAppException(FORBIDDEN)` on violation

---

## G5. Status/State Machine with Transitions
**Modules:** Auth (AccountStatus), Activities (ActivityStatus), Registration Links (IntakeStatus), Users (AccountStatus + IntakeStatus)
- **Explicit states** — PENDING → ACTIVE/COMPLETED → REVOKED/CANCELLED/REJECTED
- **Terminal states** — REVOKED, CANCELLED, REJECTED, COMPLETED (immutable)
- **Transition guards** — validate current state before allowing next
- **Auto-transitions** — SCHEDULED → IN_PROGRESS on attendance (Activities)

---

## G6. Expiry Enforcement on Tokens/Links
**Modules:** Auth (refresh/access/temp password/OTP/reset/setup tokens), Registration Links (invite links)
- **Timestamp field** — `expiresAt` / `expiresAt` on every expirable entity
- **Check** — `now > expiresAt` → invalid/expired error
- **Default TTLs** — 30d (refresh), 7d (access), 48h (temp pwd), 10min (OTP), 15min (reset/setup), 72h (invite links)
- **Usage caps** — `maxUses` / `usageCount` (Registration Links)

---

## G7. Dual Uniqueness Check (Phone + Email)
**Modules:** Registration Links, Users
- **Phone** — sanitize (`PhoneSanitizer.toInternationalDigits`) → `findOne({ phoneNumber })`
- **Email** — normalize (trim + lowercase) → `findOne({ email })`
- **Conflict error codes** — intake-aware: `PENDING_REVIEW` → `*_ALREADY_REVIEWED`; else `*_ALREADY_EXISTS`
- **Self-exclusion on update** — `$ne: currentId` in uniqueness query

---

## G8. Age Eligibility Gate (JR: 18-30, AP: >30)
**Modules:** Registration Links, Users
- **Shared util** — `isJrAgeEligible(dob)`, `JR_AGE_RANGE` (MIN=18, MAX=30)
- **Role-specific** — MEMBER/PC require JR; AP requires >30
- **Revalidation** — on dateOfBirth change during update/review

---

## G9. Cascade Revocation / Session Termination
**Modules:** Auth, Users
- **Trigger** — password reset, logout, access revocation, token reuse detection
- **Scope** — ALL refresh tokens for user (`updateMany({ userId }, { isRevoked: true })`)
- **Immediate effect** — `terminateUserSession(userId)` via Notifications gateway
- **Broadcast** — notify other users on revocation (Users.updateAccess)

---

## G10. Audit Trail / Change History
**Modules:** Activities, Users
- **Per-change record** — changeType, changedBy, changedByName, changedAt, previousValues, newValues, reason
- **Classification** — auto-detect: RESCHEDULED, LOCATION_CHANGED, STATUS_CHANGED, TYPE_CHANGED, etc.
- **Append-only** — `changeHistory.push(record)` / `transferHistory.push(record)`
- **Drives notifications** — action/level/keys derived from changeType

---

## G11. Token/Link Generation with Cryptographic Randomness
**Modules:** Auth (refresh tokens, reset tokens, setup tokens), Registration Links (invite tokens)
- **Source** — `crypto.randomBytes()` (32 bytes for tokens, 9 bytes for invite links)
- **Encoding** — hex (tokens) / base64url (invite links)
- **Storage** — hash (SHA-256 for refresh/reset, bcrypt for OTP/temp pwd) + plaintext for invite token
- **Entropy** — 256-bit for security tokens, 72-bit for human-readable invite codes

---

## G12. Reference Code Generation (Human-Readable IDs)
**Modules:** Registration Links (`JRS-{last6}`), Activities (implicit via ObjectId slices), Users (potential)
- **Format** — prefix + last 6 chars of ObjectId (uppercase)
- **Generated on create** — after persist, before response
- **Purpose** — user-facing reference, support traceability

---

## G13. Conditional Field Revalidation on Update
**Modules:** Users (updateMember), Registration Links (reviewMember), Activities (update)
- **Only revalidate changed fields** — phone/email uniqueness if modified; age if DOB changed; PC quota if becoming PC
- **Skip unchanged** — no redundant checks, no false conflicts
- **Self-exclusion** — `$ne: currentId` for uniqueness on update

---

## G14. Flexible Date Range Resolution (Period Presets)
**Modules:** Activities, Dashboard, Users (history)
- **Presets** — month/quarter/year with UTC boundaries
- **Param override** — explicit year/month for historical views
- **Default** — current period if no params
- **Reusable helper** — `computeDateRange()`, `validateActivityDate()`, `determineStatus()`

---

## G15. Fire-and-Forget External Integrations
**Modules:** All mutating modules
- **WhatsApp** — sendTextMessage, sendTemporaryPasswordMessage, sendPasswordResetMessage
- **Email** — sendTemporaryPasswordEmail, sendPasswordResetEmail
- **Push** — PushNotificationService.sendPushNotifications
- **Drive** — uploadFile, deleteFile, createFolder
- **Pattern** — `.catch((err) => logger.warn(...))` never blocks response

---

*End of global patterns.*