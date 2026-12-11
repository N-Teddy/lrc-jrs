Analysis complete — I read all 7 services in the activity module (~3,000 lines). Here's the list, grouped by severity.

## Bugs / correctness

**`reservation.service.ts`**
1. **Public member search leaks the entire user directory** — `searchMembers` queries `userModel.find({ isDeleted: false, fullName: regex })` with no role, status, or town filter. `User` schema has no `isDeleted` field at all, so the filter is a no-op — any anonymous holder of a reservation link can enumerate names/avatars/towns of *every* user on the platform. `reserve()` likewise accepts any `memberId` platform-wide.
2. **Wrong error codes** — reservation links throw `INTAKE_LINK_NOT_FOUND` / `ACTIVITY_ALREADY_COMPLETED` for expired/invalid reservation links. These map to misleading toasts ("registration link not found", "activity already completed").
3. **`new Types.ObjectId(dto.townId)` before validation** (line 86) — if the DTO validation is ever bypassed, this throws a CastError → 500 instead of 400.
4. **Stale link state** — `createLink`'s upsert uses `$setOnInsert`, so re-creating a link for a deactivated one silently returns the inactive link (can't reactivate); `expiresAt` is frozen at activity `endDate` at creation time and never updated if the activity is rescheduled.
5. **`reserve()` can silently drop a reservation** — if `reservationDoc` is still null after the create/race path, the `$push` is skipped but the endpoint still returns `success: true`.
6. **Dedup gap** — dedup is by `normalizedName` OR `memberId`, but a member reserving via the guest path with a different name creates a second entry; also `normalized` uses NFKD but doesn't strip combining diacritics, so "José"/"Jose" don't match.
7. **Unbounded `reservations` array** in a single document — no cap, no rate limiting on the public endpoint; long-term 16 MB document risk and spam vector.

**`activity-reminder.service.ts`**
8. **Participating-town 2-week reminders emit the wrong event** — line 810 always emits `AppEvent.REMINDER_ACTIVITY_1_WEEK` even when `milestone === '2_WEEKS'` (host town correctly switches events). Participating PCs get the 1-week notification template for a 2-week heads-up.
9. **`sendActivityMilestoneReminder` always returns `true`** — even with zero coordinators or total dispatch failure, `remindersSent` gets marked, so the reminder is never retried (e.g. after PCs are appointed later).
10. **`digestYear` uses local time, month uses UTC** — `new Date().getFullYear()` vs `getUTCMonth()` can disagree around New Year, producing e.g. "December 2026" digest in January.
11. **`getTownCoordinators` doesn't filter revoked/inactive users** — `$or: [{role: PC}, {isActivePC: true}]` with no `account.isAccessRevoked`/status check → reminders go to suspended accounts.
12. **`seedDefaultTemplates` race** — `exists()` then `create()` per type on every boot; no unique index on `activityType` in the template schema → duplicate templates if multiple instances start together.

**`activity-command.service.ts`**
13. **No-op updates still emit `ACTIVITY_UPDATED`** — the event fires based on status outcome regardless of `diff.hasChanges`, so a save that changed nothing still notifies all towns.
14. **`ACTIVITY_OVERLAPPING` is dead** — the error code and translation exist, but no overlap validation anywhere in create/update. Either implement it or remove the code.

**`activity-report.service.ts`**
15. **Wrong error for early upload** — uploading a report before completion throws `ACTIVITY_ALREADY_COMPLETED` ("already completed" toast when it's actually "not yet completed").
16. **Partial-failure orphans** — files upload to Drive sequentially; if file 2 fails, file 1 is orphaned in Drive. `deleteReport` similarly deletes Drive files before the DB save — a save failure leaves DB pointing at deleted files.

**`attendance.service.ts`**
17. **`getAttendance` fabricates member stubs** — reservations merged into attendees get `phoneNumber: ''`, `role: MEMBER`, `homeTownId: ''` placeholders; a member who reserved then checked in as a guest produces duplicate entries (dedup is memberId-only for members, name-only for guests).
18. **Lock/unlock writes two collections non-atomically** — `activity.save()` then `attendanceModel.updateOne`; no transaction, no "already locked/unlocked" guards (re-lock silently overwrites `lockedBy`/`lockReason`).
19. **`unlockAttendance` uses `changeType: 'STATUS_CHANGED'` with `as any`** — type hack; attendance lock isn't a status change.

## Performance

20. **`activity-query.findStats` loads every matching activity document** into memory (no `lean`, no projection, no aggregation) — fine at small scale, degrades linearly.
21. **`findAll` fetches full attendance subdocuments** for all page activities just to count present members/guests — an aggregation or `attendees.status` projection would be much lighter; queries also aren't `.lean()`.
22. **N+1 town lookups** — `resolveIncludedTownIds` awaits `verify.require` per ID sequentially in both create and update; `findAll`/`findStats` can do up to 3 separate town lookups per request. Batch with `$in` queries.
23. **Reminder cron N+1** — `processMilestone` re-queries town + coordinators + template *per activity*; a day with 20 activities = 60+ redundant queries. Cache per run.
24. **`getMemberAttendanceHistory` returns unpaginated full docs** — all attendance records with populated activities, sorted in memory; grows unboundedly per member.
25. **`drive-administration.getFiles` O(files × activities)** — for Drive files missing DB metadata it re-scans the activities array per file; a `fileId → activity` map built once fixes it.

## Code quality / consistency

26. **Heavy `any` casts** on populated docs throughout reservation, attendance, and reminder services — the populate shapes aren't typed.
27. **`ObjectId`/string inconsistency** — some paths compare `.toString()`, others pass raw ObjectIds; `getTownLinks` PC check relies on `user.homeTownId` string equality against populated `_id`.
28. **Hardcoded bilingual labels** (`ACTIVITY_LABELS_*`, `MONTH_NAMES_*`) duplicated in the reminder service instead of using the i18n/notification key system used everywhere else.
29. **Event semantics abuse** — `drive-administration.uploadFiles` emits `DRIVE_FILE_UPLOADED` once with `activityId` set to a *fileId* and `activityTitle: 'Vault'`; `deleteFolder` emits `DRIVE_FILE_DELETED` for a folder. Notification consumers get misleading payloads.
30. **Mixed time sources** — `new Date()` vs `DateUtil.now()` used interchangeably; `formatDate` uses server locale rather than recipient's `preferredLanguage`.
31. **`recordAttendance` double-fetches the activity** — once via `requireActivity`, again inside `getAttendance` (with populate), plus a third attendance query.

- **No `VerificationService`** — every other service injects `verify` and uses `require`/`requireById`, which gives consistent `NOT_FOUND`/`INVALID_ID` error codes, `isDeleted` filtering, and safe ObjectId handling. `ReservationService` hand-rolls all of it:
  - `activityModel.findOne({ _id: dto.activityId, isDeleted: false })` — an invalid `activityId` string throws a Mongoose `CastError` → 500 instead of `ERR_ACTIVITY_INVALID_ID` → 400
  - Same in `getTownLinks`, `getPublicInfo`, `requireUsableLink`
  - `townModel.findById(townId)` + manual null check instead of `verify.require` with `ErrorCode.TOWN_NOT_FOUND`
- **No `QueryFilterUtil.townIdentifier`** — town lookup only accepts raw ObjectId; other services accept town code or ID
- **No shared DTO conventions** — `ReserveDto` is declared inline in the controller instead of `dto/`, and there's no `OperationResult`/`operationResult` wrapping or `SuccessCode` usage, so responses have a different shape than the rest of the module
- **Direct `Types.ObjectId` construction** (line 86) instead of letting `verify`/DTO validation handle it

So the service predates or bypassed the module's shared primitives — which is also why it has the `any` casts, the wrong error codes, and the silent-failure paths I flagged. If we fix it, the right move is a refactor to `VerificationService` + `QueryFilterUtil` + proper DTOs first, then the behavioral fixes (directory leak, error codes, link reactivation) on top.

## Implementation status

- [x] #1–7 reservation search scoping, errors, safe town resolution, link lifecycle, write integrity, name normalization, and reservation/rate limits.
- [x] #8–12 reminder event selection, retry behavior, UTC digest dates, active coordinator filtering, and race-safe unique template seeding.
- [x] #13–19 no-op activity events, town/time overlap validation, report timing and Drive cleanup, reservation-aware attendance, single-source lock state, and the correct lock audit event.
- [x] #20–23 aggregated activity statistics, attendance projections, batched included-town resolution, and per-run reminder caches.
- [x] #24–25 bounded member-history reads with truncation metadata and linear Drive-file metadata lookup.
- [x] #26–28 typed populated reservation/attendance data, stable town ID comparisons, and shared localized activity labels/month formatting.
- [x] #29–31 removed misleading vault events, made reminder date formatting recipient-language and UTC aware, and reused the already-loaded activity/attendance when recording attendance.
- [x] Reservation services use the shared verification and town identifier utilities, consistent DTOs, and the standard response interceptor.

The member history endpoint returns at most 500 recent attendance records and reports `totalRecords`/`isTruncated` so large histories are bounded and identifiable.
