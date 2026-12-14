# TODO

Tasks are grouped by estimated implementation difficulty.

## Easy

### Notifications

- ~~For all notifications that use church or pastoral terms, change them to normal language.~~ Done.
- ~~The user in question gets this notification:~~ Done — the "Périmètre de juridiction étendu" strings were rewritten to neutral language.

### Shared components and constants

- In `desktop/src/components`, move the items that belong in the constants folder into that folder.
- Make sure features use the global components where available. Several features still use their own built components; for example, the access feature builds its own `accessstatsoverview`.

## Medium

### Town access and selection

- ~~Depending on the towns a user is given access to, the modal and map should adapt:~~ Done — single-town users no longer see town switching, and multi-town users can only select towns they can access.
  - ~~If the user is only given access to one town, they do not need to see the town change modal or the component that displays the current town and the change, including the map.~~ Done.
  - ~~If the user has access to two towns, they can see both the modal and the map, but only the two towns they are allowed to access should be selectable; the other towns should be disabled. This prevents the user from selecting a town and getting an error saying they do not have access.~~ Done.
- ~~I updated a member's access and allowed them another town. I got a success message, but on the access and account page I still see only one allowed town, while the user can now log in to the other town. Also, given that the user has access to two towns, when logging in they should be sent to the select map page so they can choose a town, even though they are a member.~~ Done — the account page shows the member's home and granted towns, and members with multiple-town access are sent to town selection when they log in.
- ~~An app should have access to all centres by default, but on the access and account tab I see otherwise.~~ Done — AP accounts are shown with access to all towns.

### Registration and read-only access

- ~~Members should be able to view the registration list but not perform actions there.~~ Done — members can view registration reviews in towns they can read, while review actions remain unavailable.
- ~~If a user does not have access to a resource or endpoint, make it inaccessible from the frontend so the user does not see an unauthorized error(block the ui and if possible prevent the api call). This is not proper or secure.~~ Done — unavailable tabs and modals are hidden, and their queries are disabled when they are not accessible.
- ~~If a user can only read, make all frontend buttons or actions that suggest otherwise unavailable or do not display them.~~ Done — read-only users do not see review, access-management, town-scope, or account-action controls.
- ~~A member with app access can access the modals to change town access or suspend users in the access and account tab. This is not secure: they should not be able to access those modals, perform those actions, or see them in the actions.~~ Done — members cannot access the Access & Accounts tab or its management modals and actions.

### Reservation settings

- ~~Fix the repeated `PATCH /api/reservation-settings` 404 errors (`Cannot PATCH /api/reservation-settings`).~~ Done — the client now sends `PUT`, matching the backend route.

  ```text
  [Nest] WARN [HttpException] [PATCH] /api/reservation-settings - 404 (ERR_NOT_FOUND): "Cannot PATCH /api/reservation-settings"
  ```

### Report page and Google Drive credentials

- ~~When trying to access the report page, I get an error.~~ Done — Drive reads now return empty results when credentials are missing/invalid instead of a 500, and writes fail with a clear `ERR_DRIVE_NOT_CONFIGURED` message.
- ~~The server error occurs while obtaining a Google Drive access token:~~ Same fix — the malformed/missing key is now detected up front via `isConfigured`.

  ```text
  [GoogleDriveAuthClient] Failed to obtain Google Drive access token: error:1E08010C:DECODER routines::unsupported
  [AllExceptions] Unhandled error at [GET] /api/activities/report/drive-files
  Error: error:1E08010C:DECODER routines::unsupported
  ```

### Loading and deep links

- ~~We need a proper design for a loading screen, not the junk in the router page.~~ Done — replaced the plain router spinner with a branded loading screen and accessible loading status.
- ~~Make sure the deep link works so users will not have any issues.~~ Done — recovery links now open during an active session, login links prefill the email, and member notifications open the requested member detail tab.

## Hard

### Code organization and architecture

- For the enums, having all these folders is a waste. Group them together by category and put them in fewer files.
- `core` only has one folder. Some folders in `src` could go in there, if possible or necessary, to declutter `src`.
- Multiple features still have JavaScript logic mixed with the UI. Separate and strictly keep them apart so the UI only imports that logic.

### Dashboard overview error

- ~~Fix the dashboard overview error: `requestedTown?.trim is not a function` in `DashboardService.getOverview`.~~ Done — `homeTownId` arrives as an ObjectId from the JWT user doc; it's now coerced to a string in the controller and normalized defensively in the service.

  ```text
  [Nest] ERROR [AllExceptions] Unhandled error at [GET] /api/dashboard/overview?period=month&year=2026&month=12
  TypeError: requestedTown?.trim is not a function
      at DashboardService.getOverview (apps/server/src/modules/dashboard/services/dashboard.service.ts:105:43)
      at DashboardController.getOverview (apps/server/src/modules/dashboard/dashboard.controller.ts:54:34)
  ```

### Access and reservation endpoint errors

- Investigate the forbidden responses for registration links and reservation settings:

  ```text
  [Nest] WARN [HttpException] [GET] /api/registration-links?townId=6af4c4460a0c5737240a8273 - 403 (ERR_FORBIDDEN): "Forbidden App Exception"
  [Nest] WARN [HttpException] [GET] /api/registration-links/pending-reviews?townId=6af4c4460a0c5737240a8273 - 403 (ERR_FORBIDDEN): "Forbidden App Exception"
  [Nest] WARN [HttpException] [GET] /api/reservation-settings - 403 (ERR_FORBIDDEN): "Forbidden App Exception"
  ```

- Confirm that the access update and user list requests work with the intended town access:

  ```text
  [Nest] LOG [HTTP] [PATCH] /api/users/6b18a2b94f695982c495f4b6/access 200 - 10ms
  [Nest] LOG [HTTP] [GET] /api/users?townId=6af4c4460a0c5737240a8273&hasAppAccess=true&page=1&limit=50 200 - 24ms
  ```
