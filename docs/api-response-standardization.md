# API Response Standardization

## Status

This document is the implementation and rollout plan for standardized API success responses.

The migration is intentionally incremental. The existing global response interceptor remains in
place so read endpoints, older clients, token refresh, and the API endpoint tester keep receiving
the same response envelope while mutation endpoints adopt semantic success codes one group at a
time.

Implementation progress:

- [x] Phase 1 foundation and users vertical slice
- [x] Phase 2 activities, attendance, and Drive
- [x] Phase 3 registration and intake
- [x] Phase 4 auth and notifications
- [x] Phase 5 contract cleanup

## 1. Goals

- Return a stable response envelope from every JSON API endpoint.
- Let the server describe the semantic result with a machine-readable `successCode`.
- Translate that code in the client using the active locale.
- Emit at most one success or error toast for an HTTP operation.
- Keep UI-only feedback, such as clipboard notifications, in components.
- Support desktop and mobile without coupling server semantics to one client's toast policy.
- Preserve the established response envelope for read endpoints and existing clients.

## 2. Non-goals

- HTTP responses do not decide whether a particular client must show a toast.
- `SuccessCode.OPERATION_SUCCESS` is not a mechanism for hiding feedback.
- Streaming and download endpoints are not wrapped in JSON envelopes.
- This migration does not standardize WebSocket events or non-HTTP updater errors.

## 3. Standard response contracts

### 3.1 HTTP envelope

`packages/shared/src/types/api-response.interface.ts` owns the wire contract:

```ts
export interface ApiResponse<T> {
  success: true;
  statusCode: number;
  successCode?: SuccessCode;
  data: T;
  meta?: PaginationMeta;
  timestamp: string;
}
```

`successCode` is optional because read-only and not-yet-migrated endpoints do not need one.
Mutation endpoints in the migration matrix return one. Success prose is not part of the transport
contract; clients translate `successCode`. Error responses retain their separate `message` field.

### 3.2 Operation result

Mutation services return an explicit result:

```ts
export interface OperationResult<T> {
  data: T;
  successCode: SuccessCode;
  meta?: PaginationMeta;
}

export function operationResult<T>(
  data: T,
  successCode: SuccessCode,
  meta?: PaginationMeta,
): OperationResult<T> {
  return { data, successCode, meta };
}
```

The presence of a valid `successCode` is the discriminator. The response interceptor must not use
generic properties such as `data` or `message` alone to identify an operation result because those
names can also occur in domain objects.

## 4. Server architecture

```text
Service
  returns OperationResult<T> for a migrated mutation
            |
Controller
  returns the service result normally; no @Res() and no response factory
            |
Global ApiResponseInterceptor
  wraps both legacy values and OperationResult<T>
  preserves Nest's HTTP status
            |
HTTP envelope
  { success, statusCode, successCode?, data, meta?, timestamp }
```

### 4.1 Keep and evolve the global interceptor

Rename is optional, but `TransformResponseInterceptor` remains registered as an
`APP_INTERCEPTOR`. It must:

1. Detect `OperationResult<T>` using `successCode`.
2. Put `result.data`, `result.successCode`, and `result.meta` in the envelope.
3. Continue wrapping ordinary controller return values as before.
4. Preserve the existing pagination compatibility behavior during migration.
5. Leave manually handled responses and streams alone once headers have been sent.

This avoids controller-level `@Res()`, module-provider scope problems, manual status duplication,
and loss of Nest response serialization.

### 4.2 HTTP 204 rule

A `204 No Content` response cannot carry a success code. Any operation that requires a centralized
success toast must return a body. During this migration, such deletes return:

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "success": true,
  "statusCode": 200,
  "successCode": "SUCCESS_MEMBER_DELETED",
  "data": null,
  "timestamp": "..."
}
```

An endpoint may retain `204` only when its migration matrix explicitly marks success feedback as
silent.

## 5. Client architecture

The Axios response interceptor reads `successCode` before returning `body.data`. It delegates
translation and toast dispatch to `ErrorService.handleSuccess`.

Success feedback is emitted only when:

- the response contains a recognized `successCode`;
- the request method is `POST`, `PUT`, `PATCH`, or `DELETE`;
- the request did not set `skipToast` or `skipSuccessToast`.

Request configuration supports independent policies:

```ts
declare module 'axios' {
  interface AxiosRequestConfig {
    skipToast?: boolean; // compatibility: suppress success and error feedback
    skipSuccessToast?: boolean;
    skipErrorToast?: boolean;
  }
}
```

`skipSuccessToast` is used for background work, push-token registration, notification maintenance,
or flows that provide inline success UI. `skipErrorToast` is used only where the caller provides an
inline error. `skipToast` remains as a compatibility shortcut for suppressing both.

The semantic server code never changes merely to influence a client's presentation policy.

## 6. Component rules

- Remove a component's `toast.success` only after its endpoint returns a `successCode`.
- Remove `ErrorService.handle(error)` only when the error came through `HttpService` and the request
  did not suppress interceptor error handling.
- Keep catch blocks for local loading, modal, retry, and inline validation state.
- Keep success toasts for UI-only actions such as copying to the clipboard.
- Keep explicit handling for updater, filesystem, Electron, or other non-HTTP errors.
- Audit desktop and mobile callers before marking an endpoint migrated.

## 7. Success-code and locale rules

Each code describes what happened, not how it should be displayed. Branching operations select a
specific code in the service, for example:

```ts
const successCode = dto.resendInvite
  ? SuccessCode.ACCESS_CREDENTIALS_RESENT
  : dto.isAccessRevoked
    ? SuccessCode.ACCESS_REVOKED
    : SuccessCode.ACCESS_UPDATED;
```

Locale validation must enforce both:

1. English and French contain the same keys.
2. Every `SuccessCode` enum value exists in both locale files.

If dynamic interpolation is required, add a narrowly typed `successParams` contract. Do not return
an English sentence as the fallback transport contract.

## 8. Endpoint migration matrix

Before migrating a group, record every mutation with these columns:

| Endpoint | Status | Success code or branch | Success feedback | Dynamic params | Client callers |
|---|---:|---|---|---|---|
| `POST /users` | 201 | `MEMBER_CREATED` | toast | none | desktop, mobile |
| `PATCH /users/:id` | 200 | `MEMBER_UPDATED` | toast | none | desktop, mobile |
| `PATCH /users/:id/access` | 200 | access branch | toast | none | desktop |
| `POST /users/change-pc` | 200 | appointment/transfer branch | toast | none | desktop |
| `POST /users/:id/transfer` | 200 | `TOWN_TRANSFERRED` | toast | none | desktop |
| `DELETE /users/:id` | 200 | `MEMBER_DELETED` | toast | none | desktop |
| `PATCH /users/preferences/language` | 200 | `LANGUAGE_PREFERENCE_UPDATED` | caller policy | none | desktop, mobile |
| `POST /activities` | 201 | `ACTIVITY_CREATED` | toast | none | desktop |
| `PATCH /activities/:id` | 200 | updated/cancelled/reopened/closed branch | toast | none | desktop |
| `DELETE /activities/:id` | 200 | `ACTIVITY_DELETED` | toast | none | desktop |
| `POST /activities/:id/attendance` | 200 | `ATTENDANCE_RECORDED` | toast | none | desktop |
| `POST /activities/:id/attendance/lock` | 200 | `ATTENDANCE_LOCKED` | toast | none | desktop |
| `POST /activities/:id/attendance/unlock` | 200 | `ATTENDANCE_UNLOCKED` | toast | none | desktop |
| `POST /activities/:id/report` | 200 | `ACTIVITY_REPORT_UPLOADED` | toast | none | desktop |
| `DELETE /activities/:id/report/:fileId` | 200 | `ACTIVITY_REPORT_FILE_DELETED` | toast | none | desktop |
| `DELETE /activities/:id/report` | 200 | report-file/all branch | toast | none | desktop |
| `POST /activities/report/drive-upload` | 200 | `DRIVE_FILE_UPLOADED` | toast | none | desktop |
| `DELETE /activities/report/drive-file/:fileId` | 200 | `DRIVE_FILE_DELETED` | toast | none | desktop |
| `POST /activities/report/drive-folders` | 201 | `DRIVE_FOLDER_CREATED` | toast | none | desktop |
| `PATCH /activities/report/drive-folders/:id` | 200 | `DRIVE_FOLDER_RENAMED` | toast | none | desktop |
| `DELETE /activities/report/drive-folders/:id` | 200 | `DRIVE_FOLDER_DELETED` | toast | none | desktop |
| `POST /registration-links` | 201 | `INTAKE_LINK_CREATED` | toast | none | desktop |
| `DELETE /registration-links/:id` | 200 | `INTAKE_LINK_DEACTIVATED` | toast | none | desktop |
| `PATCH /registration-links/review/:memberId` | 200 | approved/rejected branch | toast | none | desktop |
| `POST /public/registration/:token` | 201 | `INTAKE_SUBMITTED` | inline success screen | none | intake web |
| `POST /auth/login` | 200 | login/temporary-password branch | caller policy | none | desktop, mobile |
| `POST /auth/complete-setup` | 200 | `AUTH_SETUP_COMPLETED` | toast | none | desktop, mobile |
| `POST /auth/refresh` | 200 | `AUTH_TOKEN_REFRESHED` | silent transport | none | desktop, mobile |
| `POST /auth/logout` | 200 | `AUTH_LOGOUT_SUCCESS` | caller policy | none | desktop, mobile |
| `POST /auth/forgot-password` | 200 | `AUTH_OTP_SENT` | inline flow | none | desktop, mobile |
| `POST /auth/verify-reset-code` | 200 | `AUTH_RESET_CODE_VERIFIED` | inline flow | none | desktop, mobile |
| `POST /auth/reset-password` | 200 | `AUTH_PASSWORD_RESET` | inline flow | none | desktop, mobile |
| `POST /auth/change-password` | 200 | `AUTH_PASSWORD_UPDATED` | inline panel | none | desktop |
| `PATCH /notifications/:id/read` | 200 | `NOTIFICATION_MARKED_READ` | silent | none | desktop, mobile |
| `PATCH /notifications/mark-all-read` | 200 | `NOTIFICATIONS_ALL_MARKED_READ` | silent | none | desktop, mobile |
| `POST /notifications/push-token` | 201 | `PUSH_TOKEN_REGISTERED` | silent | none | mobile |
| `DELETE /notifications/push-token/:token` | 200 | `PUSH_TOKEN_REMOVED` | silent | none | mobile |

The matrix covers all migrated auth, activities, attendance, Drive, registration-link,
public-intake, notification, and push-token mutations, including refresh, password-reset stages,
attendance lock/unlock, report attachment/removal, registration approval/rejection, and
notification maintenance.

## 9. Rollout plan

### Phase 1 - Foundation and users vertical slice

- Add typed `successCode` and `OperationResult<T>` to `@jrs/shared`.
- Add the user/access/PC success codes and locale strings.
- Extend the existing global server interceptor without changing legacy endpoint shapes.
- Add independent success/error toast suppression to `HttpService`.
- Migrate every users mutation, including changing member deletion from `204` to `200`.
- Remove only the corresponding desktop manual success/error handlers.
- Add contract and type checks.

### Phase 2 - Activities, attendance, and Drive

- Complete the endpoint matrix and missing codes.
- Migrate activity CRUD, attendance, locking, reports, and standalone Drive mutations.
- Remove their desktop manual HTTP feedback.
- Verify upload progress and non-HTTP Drive errors remain locally handled.

### Phase 3 - Registration and intake

- Migrate link creation/deactivation and approve/reject branches.
- Migrate public intake submission without disrupting the intake success screen.
- Use request feedback policy where the screen already presents inline success.

### Phase 4 - Auth and notifications

- Distinguish normal login from temporary-password/setup branches.
- Keep refresh and push-token operations silent through client request policy.
- Migrate reset-password stages and notification maintenance deliberately.
- Verify desktop and mobile behavior independently.

### Phase 5 - Contract cleanup

- [x] Update the API endpoint tester to require `successCode` for covered migrated mutations.
- [x] Remove stale camelCase success-locale keys after their last caller is gone.
- [x] Remove service-level English success messages that are no longer domain data.
- [x] Remove the deprecated success-envelope `message` field after clients and tests are compatible.

## 10. Verification

For each migrated endpoint verify:

- the HTTP status and envelope are correct;
- the response carries the expected code for every branch;
- exactly one localized toast appears in English and French when enabled;
- no success toast appears when `skipSuccessToast` is set;
- errors still produce one toast unless `skipErrorToast` is set;
- GET requests never create success toasts;
- desktop and mobile both render feedback correctly;
- token refresh, streams, and downloads retain their existing behavior.

Required automated coverage:

- shared type checking;
- enum-to-locale completeness validation;
- server interceptor unit tests for legacy values, operation results, pagination, and status codes;
- client interceptor tests for toast, silent success, silent error, and unwrapping;
- endpoint contract tests for migrated mutations.
