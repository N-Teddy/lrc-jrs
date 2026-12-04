# Service Decomposition and Notification Responsibility Refactor

## Summary

Refactor oversized controllers and services into responsibility-focused components while preserving every existing HTTP method, URL, request DTO, response shape, and authorization rule.

Domain services will only emit typed business events. They will no longer call WhatsApp, email, push, WebSocket, or notification delivery methods directly, nor catch notification failures. Notification delivery remains best-effort, with failures isolated and logged centrally by the notification subsystem.

## Notification Architecture

- Remove notification-related `try/catch`, `.catch()`, logging, and direct channel calls from domain services, including users, authentication, registration, birthday reminders, and activity reminders.
- Domain operations emit typed events only after their database operation succeeds. They must not await delivery or fail the business request because a notification provider is unavailable.
- Add missing events for flows currently calling channels directly, including credential delivery, password-reset OTP delivery, intake rejection messages, and scheduled WhatsApp reminders.
- Notification listeners translate events into `NotificationDispatchService.send()` calls. All channels, including direct WhatsApp/email recipients without app accounts, must go through the channel registry rather than being injected into domain services.
- Configure listeners with `@OnEvent(event, { async: true, suppressErrors: true })`. Keep recipient-resolution failures centralized in `NotificationDispatchService` and per-channel failures centralized in `ChannelRegistryService` using structured logging and `Promise.allSettled`.
- Preserve non-notification error handling where it represents business validation or intentional fallback, such as invalid dates, Cloudinary-to-local fallback, and avatar generation fallback.
- Scheduled-service counters count successfully emitted events, not confirmed external delivery. Delivery success/failure belongs to notification logs and metrics.

## Domain Decomposition

Use responsibility boundaries rather than arbitrary file splitting. As a guideline, controllers should remain below roughly 250 lines and services below roughly 350–400 lines.

### Registration links

Reorganize the module into `controllers/` and `services/` folders with exactly two route-facing services:

- `RegistrationLinksController` + `RegistrationLinksService`: protected link creation/listing/deactivation, pending reviews, and approve/reject workflows.
- `PublicRegistrationController` + `PublicRegistrationService`: public token lookup, link usability validation, and intake submission.

Both controllers retain their current route prefixes. Shared mapping and town/link lookup logic becomes small utilities or private collaborators rather than being copied between the two services.

### Activities and attendance

Split the 2,125-line service and 381-line controller into:

- Activity query service/controller: list, detail, statistics, and member history.
- Activity command service/controller: create, update, cancel/reopen, and delete.
- Attendance service/controller: get, record, lock, and unlock.
- Activity report service/controller: attach, list, and remove activity reports.
- Drive administration service/controller: standalone file/folder upload, streaming, download, rename, and deletion.

Extract shared activity lookup, mapping, status calculation, town resolution, and date validation into focused collaborators. Ensure static report routes remain registered without conflicts with `:id` routes.

### Users

Split users into:

- Member query service/controller: list, details, and statistics.
- Member command service/controller: create, update, delete, and language preferences.
- Member access service/controller: application access and allowed-town updates.
- Member transfer service/controller: town transfers.
- Town leadership service/controller: PC appointment and replacement.
- A narrow account persistence service for internal operations needed by authentication, such as updating `lastLogoutAt`.

Credential sending becomes an event handled by notification listeners. User services must not inject email, WhatsApp, push, or gateway implementations.

### Activity and birthday reminders

Split activity reminders into:

- Reminder-template service for seeding, reading, and updating templates.
- Reminder-scheduling service containing cron entrypoints.
- Reminder-candidate service containing milestone, missing-report, and monthly-digest queries.

Schedulers emit typed events for each candidate. Message rendering and channel delivery move to reminder notification listeners.

Birthday reminder querying may remain one service, but all per-user emission catches are removed and delivery stays in the notification subsystem.

### Authentication

Coordinate this work with the existing authorization/token refactor plan:

- Session service: login, setup completion, refresh, authenticated logout.
- Password-recovery service: forgot password, OTP verification, and reset.
- Password-management service: authenticated password changes.
- Shared token service: JWTs, refresh tokens, reset tokens, hashing, and comparison assertions.

Authentication services emit events for OTP and security notifications instead of injecting email or WhatsApp channels.

### Dashboard

Keep a thin dashboard orchestration service and extract:

- Member/demographic metrics.
- Activity/attendance metrics.
- Operational alerts and upcoming activities.
- Recent transfer queries.

Remove the empty `catch {}` around transfer aggregation. A failed required dashboard query should be visible; explicitly optional sections may return an empty section only through a named fallback policy that logs centrally.

### Notifications

Split the current notification service into:

- Notification inbox service: list, unread count, mark read, and mark all read.
- Push-token service: register and remove device tokens.
- Notification creation/delivery service: persistence and recipient delivery.
- Existing dispatcher, registry, listeners, channels, and gateway remain infrastructure components.

Controllers inject only the service relevant to their endpoints.

### Drive integration

Split Drive into:

- Google credential/access-token client.
- Drive folder service.
- Drive file service.
- Development mock storage adapter implementing the same internal interface.

Keep Google OAuth error handling inside the Drive integration because it is provider infrastructure, not domain notification handling. Media service remains intact unless further analysis reveals a second independent responsibility.

## Migration and Compatibility

- Implement the refactor in dependency-safe phases: notification boundary, registration links, activities, users, authentication/reminders, then dashboard/notifications/Drive.
- Add characterization tests before moving each public method.
- Register all new controllers and providers in their existing Nest modules; update internal injections to target the narrow service that owns the operation.
- Remove old monolithic providers only after all consumers and tests have migrated. Do not retain pass-through facades unless an external module still requires temporary compatibility.
- Preserve all existing HTTP routes, DTOs, Swagger contracts, status codes, event names where already adequate, and response payloads.
- Do not add an outbox collection, retry worker, database migration, or client migration in this change.
- Update the repository architecture/refactor documentation with the final component ownership map.

## Test Plan

- Notification tests:
  - Domain methods succeed when email, WhatsApp, push, or WebSocket delivery fails.
  - Domain services contain no direct channel dependencies or delivery catches.
  - Every event reaches the correct listener, recipient target, channel set, and payload.
  - One failed channel does not block other channels or recipients.
  - Listener errors are centrally logged and do not become unhandled rejections.

- Registration tests:
  - Public metadata and submission routes use only `PublicRegistrationService`.
  - Protected link and review routes use only `RegistrationLinksService`.
  - Existing token validation, duplicate detection, review, and event behavior remains unchanged.

- Split-service tests:
  - Existing activity, attendance, report, Drive, user, access, transfer, leadership, auth, reminder, dashboard, and notification scenarios pass against their new owners.
  - Module compilation tests verify every controller/provider dependency.
  - Route enumeration or endpoint tests confirm no route, method, or status code changed.
  - Static activity report routes do not conflict with dynamic activity-ID routes.

- Completion checks:
  - Server build, shared type check, affected unit suites, and endpoint tests pass.
  - No domain service imports notification channel interfaces or catches notification delivery errors.
  - No oversized service still mixes unrelated query, command, delivery, scheduling, and external-provider responsibilities.

## Assumptions

- Notification delivery is intentionally asynchronous and best-effort; business transactions are not rolled back for delivery failures.
- Existing HTTP APIs remain fully backward compatible.
- “All oversized areas” includes activities, users, reminders, registration links, authentication, dashboard, notifications, and Drive.
- Media and small cohesive services remain unchanged unless splitting is justified by responsibility, not merely line count.
