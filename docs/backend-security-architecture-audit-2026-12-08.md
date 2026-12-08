# NestJS backend security, architecture, and technical-debt audit

Date: 2026-12-08  
Scope: `apps/server`, its shared contracts in `packages/shared`, root/server package manifests, and `pnpm-lock.yaml`  
Method: static execution-path tracing, AST dependency mapping, schema/query review, and `pnpm audit --prod --json`  
Constraints observed: no application code changed; no tests created, modified, executed, or assessed

## Executive summary

The backend is not ready for production exposure without remediation. The most serious confirmed issue is a direct vertical privilege-escalation path: a PC may create or update a member with the unrestricted `UserRole.AP` value. The Google Drive integration also exposes document streams publicly and grants town-level PCs global Drive mutation powers with attacker-supplied file/folder IDs. A second class of issues comes from authorization being performed against one input while services act on another (`townId` versus `townIds`, activity `townId` versus `hostTownId`).

The audit records 4 critical, 12 high, 11 medium, and 5 low-priority confirmed findings, plus one medium deployment-dependent finding and 4 additional risks requiring environment validation. Severity reflects impact and exploitability in this application, not package-advisory severity.

Positive foundations are present: JWT authentication is global by default; DTO validation uses `whitelist` and `forbidNonWhitelisted`; refresh tokens are high-entropy and stored as SHA-256 digests; passwords and OTPs use bcrypt; common list pagination is bounded; notification records are recipient-scoped; resource authorization resolves town ownership from the database; and the main activity/notification query paths have relevant compound indexes. Graph analysis found no import cycles.

## Architecture and trust boundaries

- NestJS 11 REST and Socket.IO API using MongoDB/Mongoose 9.
- Global `JwtAuthGuard`, `RolesGuard`, exception filters, logging, and response transformation are registered in `app.module.ts`.
- `@Public()` and `@SetupToken()` bypass the global access-token guard. `@Authorize()` supplies role/town/resource policy to `RolesGuard`.
- AP is globally privileged. PC can read broadly but may write only its home town. Member can read its home town plus `allowedReadTownIds` and cannot write through policy-protected endpoints.
- Core state is split among users, towns, activities, attendance, registration links, refresh/reset tokens, and notifications. Google Drive/Cloudinary, SMTP, WhatsApp, Expo, Sentry, and Socket.IO are external trust boundaries.
- Notifications are in-process asynchronous event listeners; scheduled reminders run in every application instance.

## Critical findings

### C-01 — PC can create or promote an AP account (confirmed)

Evidence: `MemberCommandController` permits AP and PC for create/update (`src/modules/users/controllers/member-command.controller.ts:34-39,80-85`). Both DTOs expose the complete `UserRole` enum (`create-member.dto.ts:47-54`; `UpdateMemberDto` inherits it), and the service assigns it without actor-based restriction (`member-command.service.ts:90-97,261-264`).

Impact: a PC can create a new AP with credentials or promote an existing same-town account to AP, obtaining national administrative authority.

Remediation: make role assignment an explicit privileged command. PC must be limited to `MEMBER` (and only the separately governed PC appointment flow should assign PC); AP creation/promotion must be AP-only. Enforce this in the service/domain layer as well as route policy, and prevent self-promotion and mutation of equal/higher-privileged accounts.

### C-02 — Google Drive reports are publicly readable (confirmed)

Evidence: both stream and download routes are `@Public()` (`drive-administration.controller.ts:95-104`) and pass an arbitrary `fileId` directly to the Drive client (`:107-124`; `drive-administration.service.ts:36-38`). No activity, report, user, or town ownership check occurs.

Impact: anyone who obtains or guesses/leaks a Drive file ID can retrieve a potentially sensitive report without authentication. File IDs are also returned in API responses and embedded in links.

Remediation: remove `@Public()`. Resolve the file ID to its activity/report record, authorize the authenticated user against that activity’s town scope, and only then stream. Use short-lived signed application URLs only if unauthenticated delivery is a documented requirement.

### C-03 — PCs have global destructive Drive access (confirmed)

Evidence: Drive upload/delete/folder mutation uses legacy `@Roles(AP, PC)` without resource/town policy (`drive-administration.controller.ts:52-92`). With no town input, `RolesGuard` defaults the check to the caller’s home town (`roles.guard.ts:61-83`), while the service sends arbitrary client-supplied IDs directly to Drive (`drive-administration.service.ts:94-119,134-147,176-207`). Drive queries/actions are not constrained to the configured root folder.

Impact: any PC can upload into, rename, or delete arbitrary folders/files visible to the service account, including other towns’ reports or unrelated Drive content.

Remediation: remove the global “Drive administration” surface from PC access. Model every managed file/folder with an owning town and root ancestry, verify ancestry server-side, use activity-scoped commands for PC operations, and reserve vault-wide administration for AP.

### C-04 — production bootstrap provisions a known privileged account and mutates live data (confirmed)

Evidence: `ProductionInitService` is always registered (`app.module.ts:56-59`) and on every startup seeds towns, conditionally provisions a designated PC account, grants all-town read scope, and rewrites avatars (`production-init.service.ts:27-141`). Seed configuration has a hard-coded fallback password (`core/config/config.ts:137-140`; `database/seeds/data/users.data.ts:25`). Errors are swallowed after logging (`production-init.service.ts:143-146`).

Impact: a fresh or misconfigured production database can receive a predictable privileged account; every deployment performs uncontrolled writes; initialization failure does not fail the deployment.

Remediation: remove seeders from the runtime application module. Replace them with a separately authorized, one-time, idempotent provisioning command requiring an explicit production flag and a non-default secret. Fail closed and record an auditable provisioning result.

## High findings

### H-01 — `townIds` bypasses member town authorization (confirmed)

The guard authorizes only query key `townId` (`member-query.controller.ts:20-29`), while `MemberQueryDto` also accepts `townIds` and the service gives `townIds` precedence (`town-filter.dto.ts:12-17`; `member-query.service.ts:50-67`). A member can omit `townId`, pass arbitrary towns in `townIds`, pass the guard against their home town, and receive names, phone numbers, emails, roles, and account data from other towns.

Remediation: derive one canonical authorized scope object in the guard/domain layer. Validate every requested town in `townIds` against it, or restrict multi-town queries to AP/authorized PC roles. Services must consume the authorized scope rather than raw request fields.

### H-02 — activity creation authorizes the wrong town field (confirmed)

The create route authorizes body `townId` (`activity-command.controller.ts:29-38`), but the service separately trusts `hostTownId` and `includedTownIds` (`activity-command.service.ts:74-109`). A PC can pass its home town as `townId` and another town as host, creating and notifying on behalf of that town. Updates also allow an authorized host-town PC to move the location or add participating towns without authorization for those targets (`:176-193,234-248`).

Remediation: define the security owner (normally `hostTownId`) and authorize that field. Validate location/participant-town changes against explicit business permissions before persistence and event emission.

### H-03 — no brute-force or public-endpoint rate limiting (confirmed)

No throttling module/middleware exists. Login, forgot-password, OTP verification, password reset, public registration, health diagnostics, and WebSocket handshakes are externally callable without per-IP/account/device limits.

Impact: credential stuffing, OTP guessing across repeated records/accounts, notification abuse, registration spam, bcrypt CPU exhaustion, and error-monitoring floods.

Remediation: add route-specific distributed or deployment-compatible rate controls, with stricter account+IP limits for login/OTP/reset and token+IP limits for public registration. Keep anti-enumeration responses and add temporary account/OTP lock state atomically.

### H-04 — setup JWT remains a password-reset capability after setup (confirmed)

`SetupJwtStrategy` checks only signature, expiry, purpose, and user existence (`setup-jwt.strategy.ts:21-35`). `completeSetup` does not require the account still to be temporary or invalidate previously issued setup JWTs (`session.service.ts:117-164`).

Impact: a stolen setup token can repeatedly overwrite the permanent password until it expires, including after the legitimate user completed setup.

Remediation: add a one-time setup nonce/version stored on the user, require `MUST_CHANGE_PASSWORD` plus current temporary state, consume the nonce atomically, and revoke all sessions on completion.

### H-05 — password changes do not invalidate sessions (confirmed)

Normal password change saves the new hash but does not revoke refresh tokens or advance `lastLogoutAt` (`password-management.service.ts:30-60`). Setup completion has the same issue. Only password recovery revokes refresh tokens (`password-recovery.service.ts:169-174`).

Impact: a stolen access/refresh token remains usable after the user changes their password.

Remediation: in one security workflow, update the password, advance a session-version/credential-change timestamp, revoke all refresh tokens, and reject access tokens issued at or before that version/time.

### H-06 — refresh rotation is raceable (confirmed)

Rotation reads the token, checks `isRevoked`, later saves it revoked, then inserts its replacement in separate operations (`token.service.ts:155-201`). Concurrent requests can both pass the check and receive valid replacement tokens.

Remediation: atomically claim the presented token with `findOneAndUpdate` filtered on `isRevoked:false` and unexpired state, then create/link the replacement in a transaction. Treat a failed claim as reuse and revoke the family.

### H-07 — password reset is not atomic and reset tokens are stored in plaintext (confirmed)

OTP attempts use read/increment/save; successful verification stores the raw reset token; reset reads it, changes the password, then marks it used (`password-reset-token.service.ts:40-89`; `password-recovery.service.ts:144-174`). Concurrent reset calls can both succeed. A database read exposes active reset bearer tokens.

Remediation: store only a digest of the reset token; atomically consume it before/with the password update in a transaction; use atomic attempt increments/lockout; invalidate the OTP when the reset token is issued.

### H-08 — disabling `hasAppAccess` does not reliably revoke access (confirmed)

Access updates may set only `account.hasAppAccess=false` (`member-access.service.ts:59-87`), and profile updates do the same (`member-command.service.ts:274-276`). `JwtStrategy` checks `isAccessRevoked` but not `hasAppAccess` or full account status (`jwt.strategy.ts:28-48`). Routes without an authorization policy return true in `RolesGuard` (`roles.guard.ts:41-43`), and AP/PC policy checks do not require app access.

Remediation: centralize account eligibility in JWT validation and require active status, app access, and non-revocation. Make “disable access” one atomic operation that also revokes sessions and terminates sockets.

### H-09 — WebSocket authentication accepts the wrong token purpose and ignores logout (confirmed)

The gateway verifies a JWT but does not check `purpose`, `iat` against `lastLogoutAt`, or a session version (`in-app.gateway.ts:39-97`). It accepts tokens in the query string (`:48-50`) and configures wildcard CORS with credentials (`:22-25`). A setup token can therefore open a user notification socket, and logged-out access tokens remain valid until expiry.

Remediation: reuse the same access-token verifier/account/session checks as HTTP; reject non-access purpose; remove query-string tokens; configure an origin allowlist; disconnect sessions on credential/access changes.

### H-10 — multipart uploads are unbounded and content is trusted (confirmed)

All file routes use memory-buffering Multer interceptors without file-count/size limits or file filters (`drive-administration.controller.ts:52-63`; `activity-reports.controller.ts:32-52`; `member-command.controller.ts:34-65`; `public-registration.controller.ts:43-52`). Drive uploads accept any MIME string and buffer; avatar validation trusts the client MIME and permits SVG/GIF (`media.service.ts:13-33`).

Impact: memory exhaustion, storage abuse, malicious content upload, and expensive external API work. Local SVGs are served from the application origin.

Remediation: set global and route-specific count/size limits, inspect magic bytes, allow only required document/image formats, reject SVG unless sanitized/rasterized, stream large documents, and validate before external upload.

### H-11 — attendance accepts arbitrary member IDs and races its lock (confirmed)

Recording validates only ObjectId syntax and never verifies member existence or membership in an authorized participating town (`attendance.service.ts:67-111`). Retrieval populates and returns member contact details (`:163-215`). Record, activity-status update, and lock are separate writes (`:114-137,256-287`), allowing a concurrent record to land after a lock.

Remediation: validate all member IDs in one scoped query, reject missing/out-of-scope members, cap attendee counts, and atomically update attendance only while the activity is unlocked. Keep lock state in one authoritative record or update both records transactionally.

### H-12 — installed server dependencies include remotely relevant DoS advisories (confirmed)

The lockfile audit reports 4 high, 9 moderate, and 2 low advisories on server production paths. High items are `body-parser` 2.3.0 (GHSA-27r3-jxmh-p828), `engine.io` 6.6.11 (GHSA-v775-f652-7rv6 and GHSA-c8pq-854x-25q2), and `ws` 8.21.3/8.22.0 (GHSA-37g9-w4hg-h9qr). The first-party absence of rate/upload limits increases DoS exposure.

Remediation: identify the smallest parent-package updates that resolve these exact lockfile paths, review release compatibility, update the lockfile deliberately, and rerun the production audit. Do not apply blind force upgrades.

## Medium findings

### M-01 — permissive CORS and missing HTTP hardening (confirmed)

HTTP reflects any origin while allowing credentials (`main.ts:46-51`); Socket.IO uses `origin:'*'` with credentials. Helmet/security headers are absent. Restrict origins by environment/client, disable credentials if bearer-only, and add a reviewed security-header policy. CSRF is currently low risk because authentication uses bearer headers, but must be revisited if cookies are introduced.

### M-02 — public diagnostics and API documentation enlarge the attack surface (confirmed)

Swagger is always exposed and persists bearer authorization in browser storage (`swagger.config.ts:24-29`). `/test-sentry` is public and intentionally throws (`health.controller.ts:49-58`). `/health` publicly discloses database dependency state (`:38-46`). Disable Swagger and the Sentry trigger in production or protect them administratively; split minimal liveness from protected readiness.

### M-03 — registration-link capacity and intake review are raceable (confirmed)

Public submission checks link usability, creates a member, then increments usage in separate saves (`public-registration.service.ts:91-130`), so concurrent submissions can exceed `maxUses` or leave a member without a usage increment. Review checks pending state then saves a decision without an atomic predicate (`registration-links.service.ts:273-397`), allowing conflicting decisions/events.

Remediation: atomically reserve a link use with an active/unexpired/capacity predicate and use a transaction with member creation. Claim a pending intake with `findOneAndUpdate` filtered on pending state.

### M-04 — approved “app access” does not create usable credentials (confirmed functional bug)

Intake approval only flips `hasAppAccess` (`registration-links.service.ts:352-357`); it does not generate a password, change account status, or dispatch credentials. Public applicants begin without a password and with `PENDING_ACTIVATION` (`public-registration.service.ts:106-126`). Use the same credential-issuance domain workflow as normal access grants.

### M-05 — Drive listing leaks global metadata to every authenticated user (confirmed)

Folder/file listing routes have no role or town policy (`drive-administration.controller.ts:36-50`), and the service reads all Drive files plus all report-bearing activities (`drive-administration.service.ts:40-91`). Restrict to AP or return only files attached to activities in the caller’s authorized scope.

### M-06 — arbitrary Drive folder IDs are interpolated and root ancestry is not enforced (confirmed)

The Google query is assembled from caller-controlled folder IDs and descendant IDs (`google-drive-document.storage.ts:132-150`), while create/rename/delete accept IDs without proving root ancestry. Use strict Drive-ID validation, parameter-safe query construction/escaping, and root-descendant verification for every operation.

### M-07 — notification route ordering makes “mark all read” unreachable (confirmed functional bug)

`PATCH :id/read` is declared before `PATCH mark-all-read` (`notification-inbox.controller.ts:53-65`). The literal request can match the parameter route as ID `mark-all-read`, which then fails ObjectId validation. Declare the literal route first or choose non-overlapping paths.

### M-08 — in-process notifications are lossy and non-idempotent (confirmed architecture risk)

State-changing services call `eventEmitter.emit` and return without awaiting listeners. Listener work and channel dispatch catch/log failures, with no durable event/outbox, delivery state, deduplication key, or retry record (`notification-dispatch.service.ts:71-85`). A crash can lose notifications; repeated events/schedulers can duplicate them.

Remediation: for notifications that represent business obligations, persist an outbox record in the same transaction, claim deliveries idempotently, and record per-channel outcomes. Keep best-effort UI notifications in-process only where loss is acceptable.

### M-09 — scheduled work duplicates in multi-instance deployments (deployment-dependent but likely)

Daily/monthly cron handlers run in the application process (`birthday-reminder.service.ts:35`; `activity-reminder.service.ts:468,481`) with no distributed claim or idempotency record. More than one replica will send duplicates. Add a database-backed lease/idempotency key if horizontal deployment is used.

### M-10 — hard deletion leaves orphaned domain and security records (confirmed)

User deletion removes only the user and recomputes a town counter (`member-command.service.ts:348-380`). Attendance references, activity audit actors, notifications, registration creators, refresh/reset tokens, and transfer history are not reconciled. Define retention/anonymization rules and perform a transactional deletion/anonymization workflow.

### M-11 — errors and telemetry can disclose sensitive request data (confirmed)

`HttpExceptionFilter` returns 5xx exception messages/details even in production (`http-exception.filter.ts:24-76`). Sentry receives full URL, params, and query without applying its sanitizer to params/query (`all-exceptions.filter.ts:59-74`; `sentry.service.ts:166-174`). HTTP logs include complete URLs (`logging.interceptor.ts:18-31`), while push tokens are path parameters (`push-token.controller.ts:31-37`). Sanitize all channels, suppress production 5xx internals, and move bearer-like values out of URLs.

### M-12 — multi-document invariants lack transactions/atomic constraints (confirmed)

PC quota checks precede writes, town counters are recomputed separately, transfers update the user without updating old-town counts, report uploads write Drive before MongoDB, and report deletions delete Drive before saving MongoDB. Concurrent/failing operations can violate quotas, counters, and file metadata. Use atomic conditional updates and transactions for database invariants; for external storage, use compensating state/workflows.

## Low-priority and maintainability findings

### L-01 — weak typing is explicitly permitted

Production source contains 66 `any` matches, 32 `as any` assertions, 9 `as unknown as` assertions, and 3 non-null assertions. Both Biome and Oxlint disable the explicit-any rule. High-risk examples occur in activity reports, attendance mapping, member mapping, Drive metadata, and seed updates. Introduce typed lean projections/domain mappers and remove assertions at trust boundaries first.

### L-02 — oversized services mix responsibilities

`activity-reminder.service.ts` is 935 lines, `activity-query.service.ts` 537, `dashboard.service.ts` 491, `registration-links.service.ts` 422, and `member-command.service.ts` 410. Split by cohesive use case (query assembly, state transition, delivery orchestration, mapping) while keeping the existing module boundaries. The graph identified `UserDocument`, `VerificationService`, and `CurrentUser` as high-connectivity cross-community nodes; avoid growing them into generic service locators.

### L-03 — malformed resource IDs can become 500 responses

The authorization resolver calls Mongoose `findById` directly (`resource-town-resolver.service.ts:40-65`). Invalid IDs can throw a cast error before service-level ID validation, producing an internal error rather than a stable 400/404. Validate resource IDs before querying and return the application’s canonical invalid-ID error.

### L-04 — dashboard metrics have semantic inaccuracies

The dashboard labels every non-future, non-cancelled period activity as completed, including in-progress activities (`dashboard.service.ts:351-361`). Historical turnout uses the current member count as denominator (`:273-327`), so transfers/growth rewrite historical rates. Define metric semantics explicitly and derive status from both start/end boundaries; use an event-time eligible population if historical turnout must be accurate.

### L-05 — documentation/toolchain configuration is inconsistent

The root README advertises TypeScript 5.x, the root pins TypeScript 7.0.2, and the server declares TypeScript 6.0.2. Nest runtime packages are major 11 while CLI/schematics are major 12. The server README remains the generic Nest starter. Align supported versions and replace the server README with actual bootstrap, authorization, environment, seeding, and integration behavior.

## Additional risks requiring environment validation

1. **Google service-account blast radius:** determine whether the service account can see files outside the configured root and whether Drive permissions expose `webViewLink` publicly. Code does not enforce either boundary.
2. **Proxy/IP correctness:** rate controls and audit logs will be unreliable unless trusted-proxy configuration matches the deployment. No proxy configuration is present.
3. **MongoDB transaction availability:** the remediation plan assumes a replica set or equivalent transaction support; confirm deployment topology.
4. **Secret/repository history:** credential-like root files exist, but their content was deliberately not reproduced. Confirm they contain no live secrets, remove them from tracking if sensitive, rotate affected credentials, and inspect repository history through an approved secret-scanning process.

## Prioritized remediation plan

### Phase 0 — immediate containment (same day)

1. Remove public Drive stream/download access and disable global PC Drive mutation.
2. Block PC-supplied role values and review existing users/audit history for unauthorized AP creation or promotion.
3. Disable runtime production provisioning and rotate/remove any predictably provisioned credentials.
4. Disable `/test-sentry` and restrict Swagger/health readiness in production.
5. Apply temporary edge limits to auth, intake, uploads, and Socket.IO while application-level controls are prepared.

### Phase 1 — authorization and session integrity

1. Introduce a canonical `AuthorizedScope` consumed by services; cover `townId`, `townIds`, headers, host towns, included towns, and resource ownership.
2. Separate privileged role/leadership commands from ordinary member profile DTOs.
3. Centralize account/session eligibility for HTTP and WebSocket.
4. Add one-time setup/session versions; atomically rotate refresh tokens and consume reset tokens.
5. Make password/access changes revoke all relevant sessions.

### Phase 2 — data integrity and external boundaries

1. Make registration capacity, intake review, attendance lock/write, PC quota, transfers, and counters atomic.
2. Add Drive root-ancestry and owning-town enforcement; reconcile external upload/delete failures with persisted state.
3. Add strict upload limits and content inspection.
4. Define hard-delete retention/anonymization behavior.

### Phase 3 — reliability, performance, and maintainability

1. Add durable/idempotent notification delivery where loss is unacceptable and coordinate scheduled jobs across replicas.
2. Replace unbounded dashboard/member scans with projections/aggregations and review indexes using production-shaped query plans. In particular, unanchored case-insensitive member search and `sort({fullName:1})` are not supported by the current compound indexes.
3. Remove unsafe assertions from request, database, and integration boundaries; decompose the largest services by use case.
4. Resolve the exact production dependency advisories and align TypeScript/Nest toolchain majors.

## Acceptance criteria for production readiness

- No PC-controlled input can create/promote AP, mutate another town, or operate on unowned Drive content.
- Every list, aggregate, document, attendance, registration, and socket path derives scope from authenticated server-side state.
- Setup/reset/refresh credentials are one-time under concurrency; password/access changes invalidate all sessions.
- Public/auth/upload endpoints have explicit size, count, and abuse limits.
- Business-critical state transitions are atomic or have documented compensation.
- Production startup performs no implicit seeding or privileged-account provisioning.
- Public diagnostics/docs expose no internal dependency state or intentional error trigger.
- High-severity advisories on reachable server production paths are resolved or formally risk-accepted with compensating controls.

