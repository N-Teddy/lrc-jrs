# Comprehensive End-to-End Testing Plan for @apps/server

## Overview

This document provides a detailed testing plan for all services in the `apps/server` application. The plan focuses on **behavior-driven testing** that verifies correctness without being brittle to implementation changes. Tests are designed to:
- Verify **observable behavior** (inputs → outputs, side effects)
- Mock **external dependencies** (APIs, databases, file system)
- Test **edge cases**, **error paths**, and **business rules**
- Remain stable during refactoring

---

## Test Architecture Principles

| Principle | Application |
|-----------|-------------|
| **Dependency Injection** | All services receive dependencies via constructor; mock all in tests |
| **Pure Function Testing** | Utility functions tested with direct input/output assertions |
| **Mock External Calls** | HTTP (axios), Database (mongoose), File System (fs), Cloudinary, Expo |
| **Behavior over Implementation** | Assert on return values, emitted events, database writes—not internal logic |
| **Isolation** | Each test case independent; clear mocks between tests |

---

## 1. WhatsAppService (`src/services/whatsapp.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `checkContact(phoneNumber)` | ✅ Valid Cameroonian number formats (+237, 237, 9-digit)<br>✅ Returns `true` when JiFi API returns `exists: true`<br>✅ Returns `false` on API error/timeout/network failure<br>✅ Returns `false` for invalid/empty phone numbers<br>✅ Sanitizes phone correctly before API call |
| `sendTextMessage(to, text)` | ✅ **Dev mode** (`NODE_ENV !== production`): logs and returns `true` WITHOUT calling axios<br>✅ **Prod mode**: calls JiFi API with correct payload/headers<br>✅ Returns `true` on `success: true` response<br>✅ Returns `false` on `success: false` or API error<br>✅ Handles Cloudflare bot protection detection in error logging<br>✅ Masks phone number in logs |
| `sendPasswordResetMessage(to, data)` | ✅ Renders `whatsapp/password-reset.txt` template with data<br>✅ Delegates to `sendTextMessage` |
| `sendTemporaryPasswordMessage(to, data, language)` | ✅ Selects correct template by language (`.fr.txt` vs `.en.txt`)<br>✅ Renders template with data<br>✅ Delegates to `sendTextMessage` |

### Key Mocks
- `ConfigService`: `getOrThrow` (API URL, API Key), `get('NODE_ENV')`
- `axios.get` (for `checkContact`), `axios.post` (for `sendTextMessage`)
- `TemplateLoaderUtil.render` (verify template path + context)
- `PhoneSanitizer.toInternationalDigits`, `PhoneSanitizer.maskPhoneNumber`

---

## 2. NotificationService (`src/services/notification.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `sendNotification(channel, recipient, message, metadata)` | ✅ Routes to correct strategy (whatsapp/email)<br>✅ Falls back to email when preferred channel fails<br>✅ Returns `true` if any strategy succeeds<br>✅ Returns `false` if both strategies fail<br>✅ Logs warning when fallback occurs<br>✅ Handles unknown channel gracefully (falls back to email) |

### Key Mocks
- `EmailService.send` (returns `true`/`false`)
- `WhatsAppService.send` (returns `true`/`false`)
- `Logger.warn`, `Logger.log`, `Logger.error`

---

## 3. MediaService (`src/services/media.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `uploadAvatar(file)` | ✅ Validates mime type (jpeg/png/webp/svg/gif)<br>✅ Throws `BadRequestAppException` for invalid mime<br>✅ **Cloudinary mode** (prod + creds): uploads to Cloudinary, returns secure URL<br>✅ **Cloudinary failure in dev**: falls back to local storage<br>✅ **Cloudinary failure in prod**: throws exception<br>✅ **Local mode** (dev): saves to `uploads/avatars/`, returns local URL<br>✅ Generates unique filename with timestamp + random suffix |
| `generateAndSaveDefaultAvatar(seedName, identifier, gender)` | ✅ Selects avatar style from config (`MEDIA_AVATAR_STYLE`)<br>✅ Applies gender-specific options (avataaars/lorelei/personas)<br>✅ **Cloudinary mode**: uploads SVG as PNG to Cloudinary<br>✅ **Cloudinary failure in prod**: returns SVG data URI (zero disk writes)<br>✅ **Local mode**: saves SVG file locally, returns local URL<br>✅ Filename based on identifier/seedName + timestamp |
| `shouldUseCloudinary()` | ✅ Returns `true` only when driver=cloudinary AND all 3 creds present |
| `saveBufferLocally()` | ✅ Creates directories recursively<br>✅ Resolves extension from filename/mime<br>✅ Writes buffer to file<br>✅ Returns correct public URL |
| `uploadBufferToCloudinary()` | ✅ Sets correct folder, resource_type<br>✅ For SVG: requests PNG format from Cloudinary<br>✅ Returns `secure_url` on success<br>✅ Rejects with `BadRequestAppException` on failure |

### Key Mocks
- `ConfigService`: `NODE_ENV`, `MEDIA_STORAGE_DRIVER`, `PORT`, `APP_URL`, `UPLOAD_DIR`, Cloudinary creds
- `cloudinary.uploader.upload_stream` (callback-based)
- `fs.promises.mkdir`, `fs.promises.writeFile`
- `@dicebear/core.createAvatar` (returns mock SVG object with `toString()`, `toDataUri()`)

---

## 4. EmailService (`src/services/email.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `sendEmail(options)` | ✅ **No transporter** (stub mode): logs to console, returns `true`<br>✅ **Transporter configured**: calls `sendMail` with from/to/subject/html<br>✅ Returns `true` on success<br>✅ Returns `false` and logs error on failure |
| `sendPasswordResetEmail(to, data)` | ✅ Renders `emails/password-reset.hbs` with data + computed `logoUrl`/`loginUrl`<br>✅ Calls `sendEmail` with correct subject |
| `sendTemporaryPasswordEmail(to, data, language)` | ✅ Selects template by language (`.en.hbs` vs `.hbs`)<br>✅ Computes `logoUrl`, `loginUrl`<br>✅ Sets localized subject<br>✅ Calls `sendEmail` |
| `ensureBrandingAssets()` | ✅ Creates `uploads/branding/` directory<br>✅ Copies logo from candidate paths if missing |

### Key Mocks
- `ConfigService`: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `APP_URL`, `NODE_ENV`
- `nodemailer.createTransport` → mock transporter with `verify()`, `sendMail()`
- `TemplateLoaderUtil.render`
- `fs.existsSync`, `fs.mkdirSync`, `fs.copyFileSync`

---

## 5. DriveService (`src/services/drive.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `listFolders()` | ✅ **Mock mode** (no creds): returns hardcoded fallback folders + custom mock folders<br>✅ **Live mode**: calls Google Drive API, builds parent→child paths, includes root<br>✅ Sorts alphabetically by path, root first<br>✅ Handles API errors → returns fallback |
| `getFolderAndDescendantIds(folderId)` | ✅ Builds parent→children map from `listFolders()`<br>✅ BFS traversal from folderId<br>✅ Returns Set including self + all descendants |
| `listFiles(folderId?)` | ✅ **Mock mode**: filters mock files by folderId + descendants<br>✅ **Live mode**: queries Drive API with parents clause (single or OR for multiple)<br>✅ Maps response to `IDriveFileItem`<br>✅ Handles API errors → returns empty array |
| `createFolder(name, parentId?)` | ✅ **Mock mode**: generates mock ID, computes path from parent, stores in `mockCustomFolders`<br>✅ **Live mode**: POST to Drive API, resolves parent path, returns created folder<br>✅ API error → falls back to mock creation |
| `renameFolder(folderId, name)` | ✅ **Mock folder**: updates `mockCustomFolders` entry, recomputes path<br>✅ **Live mode**: PATCH to Drive API<br>✅ API error → returns minimal folder object |
| `deleteFolder(folderId)` | ✅ Removes from `mockCustomFolders`<br>✅ **Live mode**: DELETE to Drive API<br>✅ Returns `true` on success, `false` on failure |
| `uploadFile(options)` | ✅ **Mock mode**: generates mock item, prepends to `mockFiles`, returns result<br>✅ **Live mode**: multipart upload to Drive API, sets permissions (anyone reader)<br>✅ API error (quota/network) → graceful fallback with mocked link |
| `deleteFile(fileId)` | ✅ Removes from `mockFiles`<br>✅ Mock IDs (`mock-drive-`, `drive-`) → returns `true` without API call<br>✅ **Live mode**: DELETE to Drive API |
| `getFileStream(fileId)` | ✅ **Mock ID**: returns readable stream of minimal PDF buffer<br>✅ **Live mode**: fetches metadata, determines download/export URL, returns stream<br>✅ Google Docs → exports as PDF<br>✅ Handles errors → returns `null` |

### Key Mocks
- `ConfigService`: Google Drive creds, `GOOGLE_DRIVE_ROOT_FOLDER_ID`
- `axios.post` (OAuth token), `axios.get` (list folders/files), `axios.post` (create folder), `axios.patch` (rename), `axios.delete`, `axios.post` (multipart upload)
- `crypto.createSign` (JWT signing)
- `https.Agent`
- Internal state: `mockFiles`, `mockCustomFolders`, `cachedAccessToken`

---

## 6. UsersService (`src/modules/users/users.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `findById`, `findByPhone`, `findByEmail`, `findByIdentifier` | ✅ Returns document or null<br>✅ Phone sanitization in `findByPhone`/`findByIdentifier` |
| `countActivePcsForTown(townId)` | ✅ Counts users with role=PC, isActivePC=true, not revoked |
| `create(data)` / `update(id, data)` | ✅ Basic CRUD operations |
| `findUsersWithoutAvatars()` | ✅ Filters users with missing/empty/broken avatar URLs |
| `findAll(query, scopedTownId, currentUser)` | ✅ Pagination (page, limit, skip, totalPages)<br>✅ Multi-town filter (`townIds` CSV)<br>✅ Single town scoping (`townId` + fallback to user's town)<br>✅ Role, status, isJr, hasAppAccess filters<br>✅ Search regex on name/phone/email<br>✅ Non-AP users always scoped to their town |
| `getStats(scopedTownId, currentUser)` | ✅ Counts: total, active JRs, active PCs, app access, pending activation |
| `findMemberDetail(id)` | ✅ Populates town, throws `NotFoundAppException` if missing |
| `createMember(dto, currentUser, activeTownId, file?)` | ✅ Resolves town (dto → activeTownId → user's town)<br>✅ Phone sanitization + uniqueness check<br>✅ Email uniqueness check<br>✅ JR age validation (18-30 for MEMBER/PC; >30 for AP)<br>✅ PC quota enforcement (max 2 per town)<br>✅ Generates temp password if `hasAppAccess`<br>✅ WhatsApp verification → `isWhatsappVerified`<br>✅ Avatar: uploaded file OR generated default (gender-aware)<br>✅ Sets account status: `MUST_CHANGE_PASSWORD` or `PENDING_ACTIVATION`<br>✅ Updates town `activePcCount` if PC<br>✅ Dispatches credentials (WhatsApp + Email) fire-and-forget<br>✅ Creates notification for town coordinators |
| `updateMember(id, dto, currentUser, file?)` | ✅ Phone/email uniqueness if changed<br>✅ Re-validates age if DOB changed<br>✅ Role/PC status change with quota enforcement<br>✅ Avatar: uploaded OR regenerated if gender changed (only for auto-generated)<br>✅ Recalculates town PC count<br>✅ Notifies member + coordinators on sensitive changes |
| `updateAccess(id, dto, currentUser)` | ✅ Language preference update<br>✅ Grant app access: generates temp password, dispatches credentials<br>✅ Revoke access: terminates session, broadcasts to other users<br>✅ Resend invite: generates fresh temp password<br>✅ Update allowedReadTownIds<br>✅ Notifications for each action (grant, revoke, resend, scope) |
| `deleteMember(id, currentUser)` | ✅ AP only (throws `ForbiddenAppException` for PC)<br>✅ Deletes user, updates town PC count<br>✅ Broadcasts deletion notification |
| `transferMember(userId, dto, currentUser)` | ✅ Validates both user and destination town exist<br>✅ Prevents transfer to same town<br>✅ AP can transfer anyone; PC only from their town<br>✅ Records transfer history<br>✅ Resets PC status if user was PC<br>✅ Notifies user, coordinators, broadcasts announcement |
| `changeTownPc(dto, currentUser)` | ✅ Auth: AP or current town PC only<br>✅ Validates new PC age eligibility<br>✅ Handles outgoing PC: demote or revoke access<br>✅ Enforces PC quota (max 2)<br>✅ Promotes new PC, ensures app access + credentials<br>✅ Notifies new PC, outgoing PC, broadcasts to town |
| `updateLanguagePreference(userId, language)` | ✅ Validates 'fr'/'en'<br>✅ Updates and returns new language |
| `resolveTownObjectId(identifier)` | ✅ ObjectId string → ObjectId<br>✅ Town code (case-insensitive) → ObjectId<br>✅ Invalid → null |
| `mapUser(doc)` | ✅ Maps all fields, handles populated/unpopulated town |

### Key Mocks
- `UserModel`, `TownModel` (mongoose): `findById`, `findOne`, `find`, `countDocuments`, `findByIdAndUpdate`, `findByIdAndDelete`, `create`, `save`, `populate`
- `WhatsAppService`: `checkContact`, `sendTemporaryPasswordMessage`
- `EmailService`: `sendTemporaryPasswordEmail`
- `MediaService`: `uploadAvatar`, `generateAndSaveDefaultAvatar`
- `NotificationsService`: `createNotification`, `terminateUserSession`
- `PasswordGeneratorUtil`, `PhoneSanitizer`, `UserMapperUtil`, `bcrypt`

---

## 7. TownsService (`src/modules/towns/towns.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `findAll()` | ✅ Returns all towns sorted by name, maps to DTO |
| `findById(id)` | ✅ Returns town document or null |

### Key Mocks
- `TownModel`: `find`, `findById`

---

## 8. DashboardService (`src/modules/dashboard/dashboard.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `getOverview(params, userRole, userHomeTownId)` | ✅ Resolves effective town (AP sees all, PC scoped)<br>✅ Computes date range (month/quarter/year)<br>✅ Parallel queries: members, activities, attendance, alerts, birthdays<br>✅ Attendance trend: computes members/guests/total/turnout per activity<br>✅ Recent activities (last 4 completed) with report status<br>✅ Average attendance rate, guest attendance rate<br>✅ Upcoming activity spotlight (nearest future event)<br>✅ Demographics: gender %, age brackets<br>✅ Recent transfers (last 4) with town names<br>✅ Operational alerts: pending intakes, unsealed attendance, missing reports |
| `resolveTownObjectId(identifier)` | ✅ 'all'/'national'/null → null<br>✅ ObjectId → ObjectId<br>✅ Town code (case-insensitive) → ObjectId |
| `computeDateRange(period, year, month)` | ✅ Month: exact month boundaries (UTC)<br>✅ Quarter: current quarter boundaries<br>✅ Year: full year boundaries |

### Key Mocks
- `UserModel`, `TownModel`, `ActivityModel`, `AttendanceModel`
- `BirthdayReminderService.getUpcomingBirthdays`

---

## 9. RegistrationLinksService (`src/modules/registration-links/registration-links.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `createLink(dto, currentUser)` | ✅ AP can specify town; PC uses own town<br>✅ Validates expiration (future date or hours)<br>✅ Generates secure token (base64url)<br>✅ Auto-generates title from town + token prefix<br>✅ Saves link, populates town, returns DTO |
| `getLinks(townId, currentUser)` | ✅ AP: filters by townId or all<br>✅ PC: scoped to own town<br>✅ Returns populated links sorted by createdAt desc |
| `deactivateLink(linkId, currentUser)` | ✅ PC cannot deactivate other towns' links<br>✅ Sets `isActive=false`, saves<br>✅ Notifies coordinators |
| `getPublicLinkInfo(token)` | ✅ Validates token exists<br>✅ Computes `isExpired` (date, inactive, maxUses exceeded)<br>✅ Returns link info + all towns for selection |
| `publicSubmitMember(token, dto, file?)` | ✅ Validates link: active, not expired, not exceeded maxUses<br>✅ Phone sanitization + uniqueness (handles pending review conflict)<br>✅ Email uniqueness<br>✅ Age validation (JR eligible)<br>✅ Avatar: uploaded OR generated<br>✅ Town selection: user choice overrides link default<br>✅ Creates user with `intakeStatus=PENDING_REVIEW`, `hasAppAccess=false`<br>✅ Increments link usageCount<br>✅ Notifies coordinators |
| `getPendingReviewMembers(townId, currentUser)` | ✅ AP: filters by town or all<br>✅ PC: scoped to own town<br>✅ Returns mapped users |
| `reviewMember(memberId, dto, currentUser)` | ✅ Validates member exists + `PENDING_REVIEW` status<br>✅ PC can only review own town<br>✅ **APPROVE**: updates fields, sets `APPROVED`, optional app access grant, notifies<br>✅ **REJECT**: sets `REJECTED`, adds reason, sends WhatsApp rejection, notifies |

### Key Mocks
- `LinkModel`, `UserModel`, `TownModel`
- `MediaService`, `WhatsAppService`, `NotificationsService`
- `PhoneSanitizer`, `UserMapperUtil`
- `crypto.randomBytes`

---

## 10. AuthService (`src/modules/auth/auth.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `login(loginDto)` | ✅ Finds user by email/phone<br>✅ Rejects revoked / no-app-access users<br>✅ **Temp password**: validates, checks expiry, returns `setupToken` + `requiresPasswordChange=true`<br>✅ **Permanent password**: validates, returns access+refresh tokens<br>✅ Invalid credentials → `UnauthorizedAppException` |
| `completeSetup(userId, dto)` | ✅ Hashes new password, clears temp fields, sets status=ACTIVE<br>✅ Notifies user + coordinators<br>✅ Returns new tokens |
| `refresh(refreshTokenDto)` | ✅ Validates token hash exists, not revoked, not expired<br>✅ **Reuse detection**: revokes all user sessions if reused<br>✅ Rotates token (marks old revoked, creates new)<br>✅ Returns new access token + refresh token |
| `logout(refreshTokenDto?, authHeader?)` | ✅ Revokes refresh token if provided<br>✅ Extracts userId from access token if no refresh token<br>✅ Updates `lastLogoutAt`, revokes all refresh tokens for user |
| `forgotPassword(dto)` | ✅ Anti-enumeration: always returns generic success<br>✅ Invalidates existing pending reset tokens<br>✅ Generates 6-digit OTP, hashes, saves with 10min expiry<br>✅ Delivers via WhatsApp (preferred) and/or Email<br>✅ Returns channel + masked destination |
| `verifyResetCode(dto)` | ✅ Finds latest valid reset record<br>✅ Tracks attempts (max 5 → marks used, throws)<br>✅ Validates code hash<br>✅ Generates high-entropy resetToken (15min expiry)<br>✅ Returns resetToken |
| `resetPassword(dto)` | ✅ Validates resetToken exists, not used, not expired<br>✅ Hashes new password, clears temp fields, sets ACTIVE<br>✅ Marks reset record used, revokes all sessions<br>✅ Notifies user |
| `changePassword(userId, dto)` | ✅ Validates current password<br>✅ Hashes and saves new password<br>✅ Notifies user |

### Key Mocks
- `UsersService`: `findByIdentifier`, `findById`, `update`
- `JwtService`: `sign`, `decode`
- `RefreshTokenModel`, `PasswordResetTokenModel`
- `WhatsAppService`, `EmailService`, `NotificationsService`
- `bcrypt`, `crypto`, `PasswordGeneratorUtil`, `PhoneSanitizer`

---

## 11. ActivitiesService (`src/modules/activities/activities.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `determineStatus(startDate, endDate)` | ✅ SCHEDULED (future), IN_PROGRESS (now), COMPLETED (past) |
| `findAll(query, xTownId, currentUser)` | ✅ Town scoping (header > query > user's town for non-AP)<br>✅ HostTownId, IncludedTownIds filters<br>✅ Year/Month date range filtering<br>✅ ActivityType filter<br>✅ Status filter (SCHEDULED/IN_PROGRESS/COMPLETED/CANCELLED) using effective status<br>✅ Search on title/notes<br>✅ Pagination + attendance counts per activity |
| `findStats(townId, year, month, xTownId, currentUser)` | ✅ Same scoping as findAll<br>✅ Counts by effective status<br>✅ Attendance totals, average rate, guests reached<br>✅ Type breakdown |
| `findById(id)` | ✅ Validates ObjectId, finds non-deleted, populates towns<br>✅ Computes attendance counts |
| `validateActivityDate(startDate)` | ✅ Rejects year < 2026<br>✅ Rejects past months (except 14-day grace window into previous month) |
| `create(dto, currentUser)` | ✅ Validates date, default endDate (+3h), endDate ≥ startDate<br>✅ Resolves townId (required), hostTownId (dto → user → town)<br>✅ Resolves includedTownIds (deduped, excludes hostTown)<br>✅ Sets status via `determineStatus`<br>✅ Notifies all involved towns |
| `update(id, dto, currentUser)` | ✅ Validates ObjectId, finds non-deleted<br>✅ Blocks updates on COMPLETED activities<br>✅ Detects changes: date, location, status, type, participants, details<br>✅ Validates date changes with `validateActivityDate`<br>✅ Cancellation/reopening with audit trail<br>✅ Change history with typed `changeType`<br>✅ Notifications by action type (cancelled, rescheduled, etc.) |
| `recordAttendance(activityId, dto, currentUser)` | ✅ Validates activity exists, not locked, not cancelled<br>✅ **Timing guard**: forbids before startDate<br>✅ Validates duplicate members in payload<br>✅ Processes members (valid ObjectId) + guests (requires name)<br>✅ Creates or updates attendance doc<br>✅ Auto-transitions SCHEDULED → IN_PROGRESS<br>✅ Notifies coordinators |
| `getAttendance(activityId)` | ✅ Populates member details<br>✅ Computes summary (present/absent, members/guests) |
| `delete(id, currentUser)` | ✅ Soft delete (`isDeleted=true`)<br>✅ Notifies all involved towns |
| `getMemberAttendanceHistory(memberId)` | ✅ Finds attendance docs for member<br>✅ Populates activity + towns<br>✅ Classifies external vs hub visits<br>✅ Computes hub attendance rate (attended / total hub activities)<br>✅ Streaks (consecutive attended/missed)<br>✅ Recent turnout ratio (last 5)<br>✅ Engagement level (COMMITTED/OCCASIONAL/IRREGULAR/NEEDS_FOLLOW_UP/NEW)<br>✅ Visited hubs with visit counts |
| `lockAttendance(activityId, currentUser, reason)` | ✅ AP/PC only<br>✅ Blocks if CANCELLED or SCHEDULED<br>✅ Locks activity + attendance doc<br>✅ Notifies coordinators |

### Key Mocks
- `ActivityModel`, `AttendanceModel`, `TownModel`, `UserModel`
- `DriveService`, `NotificationsService`
- `ActivityStatus`, `ActivityType`, `AttendanceStatus`, `AttendeeType`

---

## 12. NotificationsService (`src/modules/notifications/notifications.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `createNotification(dto, actorId?)` | ✅ Base query: hasAppAccess=true, not revoked, not REVOKED status<br>✅ Filters by userIds (ObjectId conversion)<br>✅ Filters by roles<br>✅ Town scoping: includes APs for cross-town visibility<br>✅ Excludes users (except sole target fallback to actor)<br>✅ Falls back to actor if no recipients after exclusions<br>✅ Inserts notification docs<br>✅ Emits WebSocket to each recipient<br>✅ Collects push tokens, sends via PushNotificationService<br>✅ Prunes invalid tokens on DeviceNotRegistered |
| `getUserNotifications(userId, queryDto)` | ✅ Filters by userId, unreadOnly<br>✅ Pagination (page, limit, totalPages) |
| `getUnreadCount(userId)` | ✅ Counts unread notifications |
| `markAsRead(userId, notificationId)` | ✅ Validates ObjectId<br>✅ Updates read=true, readAt=now<br>✅ Emits updated unread count via WebSocket |
| `markAllAsRead(userId)` | ✅ Bulk update unread → read<br>✅ Emits unread count = 0 |
| `registerPushToken(userId, dto)` | ✅ Validates Expo token format<br>✅ Removes token from any other user<br>✅ Pushes to user's pushTokens array |
| `removePushToken(userId, token)` | ✅ Pulls token from user's pushTokens |
| `terminateUserSession(userId, reason)` | ✅ Delegates to gateway |

### Key Mocks
- `NotificationModel`, `UserModel`, `TownModel`
- `NotificationsGateway`: `emitToUser`, `emitUnreadCount`
- `PushNotificationService`: `sendPushNotifications`, `isExpoPushToken`

---

## 13. ActivityReminderService (`src/modules/activities/activity-reminder.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `seedDefaultTemplates()` | ✅ Creates templates for all ActivityTypes if not exist |
| `getTemplates()` / `getTemplateByType()` | ✅ Returns mapped templates |
| `updateTemplate(activityType, dto)` | ✅ Upserts template, notifies coordinators |
| `processDailyMilestones()` | ✅ **14-day**: finds activities 13-15 days out, not reminded, sends reminder, marks sent<br>✅ **7-day**: finds activities 6-8 days out, same logic<br>✅ **Report warning**: finds completed activities in last 30 days without report, sends warning<br>✅ Returns counts |
| `processMonthlyDigest()` | ✅ Groups activities by town (host/town/included)<br>✅ For each town with PCs: sends in-app + WhatsApp digest<br>✅ Formats activities with localized type labels<br>✅ Returns townsProcessed count |
| `sendActivityMilestoneReminder(activity, milestone, appUrl)` | ✅ Resolves template checklist<br>✅ Sends in-app notification (INFO 2wks, WARNING 1wk)<br>✅ Sends WhatsApp to host town PCs with checklist + instructions<br>✅ Sends participating town reminders (no checklist)<br>✅ Returns true |
| `sendReportUploadWarning(activity, appUrl)` | ✅ In-app WARNING + WhatsApp to PCs |
| `getTownCoordinators(townId)` | ✅ Finds users with role=PC OR isActivePC=true in town |
| `formatDate(date, lang)` | ✅ Returns localized date string (weekday, date, time) |

### Key Mocks
- `ActivityModel`, `ActivityReminderTemplateModel`, `TownModel`, `UserModel`
- `TemplateLoaderUtil`, `WhatsAppService`, `NotificationsService`
- `ConfigService` (APP_FRONTEND_URL)

---

## 14. BirthdayReminderService (`src/modules/users/birthday-reminder.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `processBirthdayReminders(referenceDate)` | ✅ **Day-of**: matches month+day, computes age, notifies PCs+APs<br>✅ **7-day**: matches month+day of date+7days, notifies<br>✅ Returns counts |
| `getUpcomingBirthdays(townObjectId, targetMonth, referenceDate)` | ✅ Filters by town if provided<br>✅ Filters by month (default current)<br>✅ Parses DOB, computes age, daysUntil, isToday<br>✅ Sorting: today first, then upcoming asc, then past asc<br>✅ Returns {upcomingBirthdays, hasBirthdayToday, todayCelebrants} |
| `parseDateOfBirth(dob)` | ✅ Handles 'YYYY-MM-DD'<br>✅ Handles ISO date strings<br>✅ Returns null for invalid |

### Key Mocks
- `UserModel`
- `NotificationsService`

---

## 15. PushNotificationService (`src/modules/notifications/push-notification.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `sendPushNotifications(messages)` | ✅ Filters valid Expo tokens<br>✅ Batches up to 100 (single axios call)<br>✅ Parses tickets, collects `DeviceNotRegistered` tokens<br>✅ Returns {invalidTokens} |
| `isExpoPushToken(token)` | ✅ Validates `ExponentPushToken[...]` or `ExpoPushToken[...]` format<br>✅ Validates UUID format<br>✅ Rejects invalid strings |

### Key Mocks
- `axios.post` (Expo API)

---

## 16. SeedService (`src/database/seeds/seed.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `run(options)` | ✅ Phase 1: TownsSeeder.seed({clean})<br>✅ Phase 2: UsersSeeder.seed(townMap, {clean, mode, defaultPassword})<br>✅ Phase 3 (dev only): ActivitiesSeeder + TransfersSeeder<br>✅ Logs timing, prints credentials/transfers tables<br>✅ Throws on error |

### Key Mocks
- All seeders (TownsSeeder, UsersSeeder, ActivitiesSeeder, TransfersSeeder)

---

## 17. ProductionInitService (`src/database/seeds/production-init.service.ts`)

### Methods to Test

| Method | Test Scenarios |
|--------|----------------|
| `onApplicationBootstrap()` | ✅ Seeds towns (clean=false)<br>✅ Ensures PC Teddy exists; creates if missing<br>✅ If exists: syncs allowedReadTownIds for all towns<br>✅ Fixes broken avatar (raw/upload) → generates new<br>✅ Auto-generates avatars for all users missing them<br>✅ Swallows errors, logs only |

### Key Mocks
- `TownsSeeder`, `UsersSeeder`, `UsersService`, `MediaService`
- `PhoneSanitizer`

---

## 18. Utility Classes

### PhoneSanitizer (`src/core/utils/phone-sanitizer.util.ts`)

| Method | Test Scenarios |
|--------|----------------|
| `toInternationalDigits(input)` | ✅ '+237 693 08 71 59' → '237693087159'<br>✅ '693087159' (9 digits, starts 6/2) → '237693087159'<br>✅ '00237693087159' → '237693087159'<br>✅ Empty/invalid → '' |
| `maskPhoneNumber(phone)` | ✅ Sanitizes first, then masks middle (3 start + •••••• + 3 end)<br>✅ Short numbers returned as-is |

### PasswordGeneratorUtil (`src/core/utils/password-generator.util.ts`)

| Method | Test Scenarios |
|--------|----------------|
| `generateTemporaryPassword(length?)` | ✅ Returns 'JRS-' + random chars from allowed set<br>✅ Default length 10, customizable<br>✅ Cryptographically strong (crypto.randomBytes) |
| `generateNumericOtp()` | ✅ Returns 6-digit string (100000-999999) |

### TemplateLoaderUtil (`src/core/utils/template-loader.util.ts`)

| Method | Test Scenarios |
|--------|----------------|
| `render(relativePath, context)` | ✅ Resolves template from candidate paths<br>✅ Compiles with Handlebars, caches<br>✅ Renders with context<br>✅ Throws if template not found |

### UserMapperUtil (`src/core/utils/user-mapper.util.ts`)

| Method | Test Scenarios |
|--------|----------------|
| `mapUser(doc)` | ✅ Handles populated + unpopulated homeTownId<br>✅ Maps all fields including nested account, transferHistory, intake fields<br>✅ Converts dates to ISO strings |

---

## Test Implementation Guidelines

### 1. Test File Organization
```
apps/server/src/
├── services/
│   ├── whatsapp.service.spec.ts
│   ├── media.service.spec.ts
│   ├── email.service.spec.ts
│   ├── drive.service.spec.ts
│   └── notification.service.spec.ts
├── modules/
│   ├── users/
│   │   └── users.service.spec.ts
│   ├── towns/
│   │   └── towns.service.spec.ts
│   ├── dashboard/
│   │   └── dashboard.service.spec.ts
│   ├── registration-links/
│   │   └── registration-links.service.spec.ts
│   ├── auth/
│   │   └── auth.service.spec.ts
│   ├── activities/
│   │   ├── activities.service.spec.ts
│   │   └── activity-reminder.service.spec.ts
│   ├── notifications/
│   │   ├── notifications.service.spec.ts
│   │   └── push-notification.service.spec.ts
│   └── users/
│       └── birthday-reminder.service.spec.ts
├── core/utils/
│   ├── phone-sanitizer.util.spec.ts
│   ├── password-generator.util.spec.ts
│   ├── template-loader.util.spec.ts
│   └── user-mapper.util.spec.ts
└── database/seeds/
    ├── seed.service.spec.ts
    └── production-init.service.spec.ts
```

### 2. Common Test Utilities
```typescript
// test-utils/mock-factory.ts
export const createMockUser = (overrides = {}) => ({
  _id: new Types.ObjectId(),
  id: 'user-1',
  fullName: 'Test User',
  phoneNumber: '237693087159',
  email: 'test@example.com',
  role: UserRole.MEMBER,
  homeTownId: new Types.ObjectId(),
  // ... all required fields
  ...overrides,
});

export const createMockTown = (overrides = {}) => ({
  _id: new Types.ObjectId(),
  name: 'Douala',
  code: 'DLA',
  ...overrides,
});

// test-utils/db-mocks.ts
export const createMockModel = <T>(methods: Partial<Record<keyof Model<T>, jest.Mock>> = {}) => ({
  find: jest.fn().mockReturnThis(),
  findOne: jest.fn().mockReturnThis(),
  findById: jest.fn().mockReturnThis(),
  findByIdAndUpdate: jest.fn().mockReturnThis(),
  findByIdAndDelete: jest.fn().mockReturnThis(),
  countDocuments: jest.fn().mockResolvedValue(0),
  create: jest.fn(),
  exec: jest.fn().mockResolvedValue([]),
  populate: jest.fn().mockReturnThis(),
  sort: jest.fn().mockReturnThis(),
  skip: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  lean: jest.fn().mockReturnThis(),
  save: jest.fn().mockResolvedValue(true),
  ...methods,
});
```

### 3. Test Patterns by Category

| Category | Pattern |
|----------|---------|
| **Happy Path** | Valid inputs → expected output + side effects verified |
| **Validation Errors** | Invalid inputs → specific exception types + messages |
| **Authorization** | Wrong role/town → `ForbiddenAppException` |
| **Not Found** | Missing entity → `NotFoundAppException` |
| **Conflict** | Duplicate unique field → `ConflictAppException` |
| **External Failure** | API/db error → graceful handling (fallback, false, log) |
| **Edge Cases** | Boundary values, empty arrays, null optionals |

### 4. Running Tests
```bash
# All tests
npm run test

# Specific service
npm run test -- --testPathPattern=whatsapp.service

# With coverage
npm run test:cov

# Watch mode
npm run test:watch
```

---

## Priority Order for Implementation

1. **Core Utilities** (pure functions, no mocks needed)
   - PhoneSanitizer, PasswordGeneratorUtil, TemplateLoaderUtil, UserMapperUtil

2. **External Services** (clear HTTP/FS boundaries)
   - WhatsAppService, EmailService, MediaService, DriveService, PushNotificationService

3. **Internal Services** (orchestrate other services)
   - NotificationService

4. **Domain Services** (business logic heavy)
   - AuthService, UsersService, RegistrationLinksService, ActivitiesService

5. **Dashboard/Reminder Services** (aggregation logic)
   - DashboardService, ActivityReminderService, BirthdayReminderService

6. **Simple Services**
   - TownsService

7. **Seed/Init Services**
   - SeedService, ProductionInitService

---

## Success Criteria

- [ ] All public methods have at least 1 happy path test
- [ ] All validation/business rule branches covered
- [ ] All error types thrown in correct scenarios
- [ ] External dependencies fully mocked
- [ ] Tests pass in isolation (no shared state)
- [ ] Coverage ≥ 80% for services, ≥ 90% for utilities
- [ ] Tests complete in < 60 seconds
- [ ] No flaky tests (no real timers, network, FS)