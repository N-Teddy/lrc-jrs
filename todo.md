[Nest] 17580  - 12/13/2026, 3:27:59 PM   ERROR [AllExceptions] Unhandled error at [GET] /api/dashboard/overview?period=month&year=2026&month=12
TypeError: requestedTown?.trim is not a function
    at DashboardService.getOverview (D:\project\lrc-jrs\apps\server\src\modules\dashboard\services\dashboard.service.ts:105:43)
    at DashboardController.getOverview (D:\project\lrc-jrs\apps\server\src\modules\dashboard\dashboard.controller.ts:54:34)
    at D:\project\lrc-jrs\node_modules\.pnpm\@nestjs+core@11.2.7_@nestjs_f94e03968f47eb621f04a7188e4215b8\node_modules\@nestjs\core\router\router-execution-context.js:39:29
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)

- depeding on the towns a user is given access to, the modal and the map should adapt. ie, if you are only given access to one town, no need for you to see the town change modal or the compent that display the current town and the change including the map. if you have access to town, you can se both the modal and the map but only the two town you are allowed access to are selectable, the other are disabled. this is so the user don't select and gat an error saying you don't have access
- [Nest] 17580  - 12/13/2026, 3:32:45 PM    WARN [HttpException] [GET] /api/registration-links?townId=6af4c4460a0c5737240a8273 - 403 (ERR_FORBIDDEN): "Forbidden App Exception"
[Nest] 17580  - 12/13/2026, 3:32:45 PM    WARN [HttpException] [GET] /api/registration-links/pending-reviews?townId=6af4c4460a0c5737240a8273 - 403 (ERR_FORBIDDEN): "Forbidden App Exception"
- members should be able to view the registration list but not perform actions there

- if the user don't have access to a resource or endpoint, make it such that it is inaccessible from the frontend so the user don't have to see unauthorised error, it is not proper and not secure.
- if the user can only read, make it such that on the frontend all the buttons or actions that siggest otherwise should be either unavailable or do not display
- [Nest] 17580  - 12/13/2026, 3:37:26 PM    WARN [HttpException] [GET] /api/reservation-settings - 403 (ERR_FORBIDDEN): "Forbidden App Exception"
- [Nest] 17836  - 12/13/2026, 3:42:49 PM     LOG [HTTP] [PATCH] /api/users/6b18a2b94f695982c495f4b6/access 200 - 10ms (IP: ::1)
- [Nest] 17836  - 12/13/2026, 3:44:35 PM     LOG [HTTP] [GET] /api/users?townId=6af4c4460a0c5737240a8273&hasAppAccess=true&page=1&limit=50 200 - 24ms (IP: ::1)
- i updated the access of a member and allowed him another town and i got a sucees message but on the access and account page, i still see only one town as allowed town while the user can now login to other town. and also, given that he has access to two town, when login in, he should be sent to the select map page so he choses town even though he is a member

- Sécurité
Il y a 5 min
Périmètre de juridiction étendu
Votre accès a été étendu avec les permissions de consultation pour d'autres paroisses
- also, the user in question gets a notification saying this above. first above, for all notification using church or pastoral terms, change them to normal, i don't want the use of those
- and another issue, under the access and account tab, that member with app access can access the modal to change town access or suspend users which is not secure, he shouldn't be able to axccess those modal perdorm actions on them or even see them in the actions
- also, an ap should have access to all centre by default but on the access and acount tab, i see other wise

[Nest] 17836  - 12/13/2026, 4:02:34 PM   ERROR [GoogleDriveAuthClient] Failed to obtain Google Drive access token: error:1E08010C:DECODER routines::unsupported
[Nest] 17836  - 12/13/2026, 4:02:34 PM   ERROR [AllExceptions] Unhandled error at [GET] /api/activities/report/drive-files
Error: error:1E08010C:DECODER routines::unsupported
    at Sign.sign (node:internal/crypto/sig:147:29)
    at GoogleDriveAuthClient.getAccessToken (D:\project\lrc-jrs\apps\server\src\modules\media\providers\google-drive\google-drive-auth.client.ts:55:46)
    at GoogleDriveDocumentStorage.listFiles (D:\project\lrc-jrs\apps\server\src\modules\media\providers\google-drive\google-drive-document.storage.ts:133:35)
    at DriveFileService.listFiles (D:\project\lrc-jrs\apps\server\src\modules\media\providers\google-drive\drive-file.service.ts:21:25)
    at DriveAdministrationService.getFiles (D:\project\lrc-jrs\apps\server\src\modules\activities\services\drive-administration.service.ts:38:46)
    at DriveAdministrationController.getFiles (D:\project\lrc-jrs\apps\server\src\modules\activities\controllers\drive-administration.controller.ts:49:23)
    at D:\project\lrc-jrs\node_modules\.pnpm\@nestjs+core@11.2.7_@nestjs_f94e03968f47eb621f04a7188e4215b8\node_modules\@nestjs\core\router\router-execution-context.js:39:29
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
- also, i get this error when i try to access the report page and on the frontend a see "Erreur
Une erreur serveur est survenue. Veuillez réessayer plus tard." if the drive creds are not set, we don't need the user to see an error, 
1
[Nest] 17836  - 12/13/2026, 8:07:21 PM    WARN [HttpException] [PATCH] /api/reservation-settings - 404 (ERR_NOT_FOUND): "Cannot PATCH /api/reservation-settings"
[Nest] 17836  - 12/13/2026, 8:07:24 PM    WARN [HttpException] [PATCH] /api/reservation-settings - 404 (ERR_NOT_FOUND): "Cannot PATCH /api/reservation-settings"
[Nest] 17836  - 12/13/2026, 8:07:25 PM    WARN [HttpException] [PATCH] /api/reservation-settings - 404 (ERR_NOT_FOUND): "Cannot PATCH /api/reservation-settings"
[Nest] 17836  - 12/13/2026, 8:07:25 PM    WARN [HttpException] [PATCH] /api/reservation-settings - 404 (ERR_NOT_FOUND): "Cannot PATCH /api/reservation-settings"
[Nest] 17836  - 12/13/2026, 8:07:26 PM    WARN [HttpException] [PATCH] /api/reservation-settings - 404 (ERR_NOT_FOUND): "Cannot PATCH /api/reservation-settings"
[Nest] 17836  - 12/13/2026, 8:07:26 PM    WARN [HttpException] [PATCH] /api/reservation-settings - 404 (ERR_NOT_FOUND): "Cannot PATCH /api/reservation-settings"
[Nest] 17836  - 12/13/2026, 8:07:26 PM    WARN [HttpException] [PATCH] /api/reservation-settings - 404 (ERR_NOT_FOUND): "Cannot PATCH /api/reservation-settings"
[Nest] 17836  - 12/13/2026, 8:07:26 PM    WARN [HttpException] [PATCH] /api/reservation-settings - 404 (ERR_NOT_FOUND): "Cannot PATCH /api/reservation-settings"
[Nest] 17836  - 12/13/2026, 8:07:27 PM    WARN [HttpException] [PATCH] /api/reservation-settings - 404 (ERR_NOT_FOUND): "Cannot PATCH /api/reservation-settings"
[Nest] 17836  - 12/13/2026, 8:07:27 PM    WARN [HttpException] [PATCH] /api/reservation-settings - 404 (ERR_NOT_FOUND): "Cannot PATCH /api/reservation-settings"
[Nest] 17836  - 12/13/2026, 8:07:27 PM    WARN [HttpException] [PATCH] /api/reservation-settings - 404 (ERR_NOT_FOUND): "Cannot PATCH /api/reservation-settings"
[Nest] 17836  - 12/13/2026, 8:07:28 PM    WARN [HttpException] [PATCH] /api/reservation-settings - 404 (ERR_NOT_FOUND): "Cannot PATCH /api/reservation-settings"
[Nest] 17836  - 12/13/2026, 8:07:28 PM    WARN [HttpException] [PATCH] /api/reservation-settings - 404 (ERR_NOT_FOUND): "Cannot PATCH /api/reservation-settings"
[Nest] 17836 

- we need a proper design for a loading screen not the junk in the router page
- also we have t make sure the deeplink works so users won't have any issues
- in the cmponents folder in the desktop/src/components, i still see stuffs that should be in the constant folder
- for the enums, i think having all these folders is a wastage, group them together or categories and put them in fewer files
- also, core only have one folder, it think  some of the folders in the src could go in there if possible or necessary that to cloud the src

- i noticed multiple features still have js logic mixed with the ui, i want it seperated and kept strictly appart such that the ui only imports those logics
- i see many still use thier built component instead of the global once like the access features building it's own accessstatsoverview