# Extensible PDF Report Engine

## Summary

Build a NestJS `ReportsModule` using Puppeteer, Handlebars HTML templates, MongoDB-backed jobs, and a desktop report builder.

The first release will support:

1. Member directory
2. Activity register
3. Town-change register
4. Member app-account report
5. Yearly activity and participation report

Each report type will have an independent service, template, filters, columns, sections, and tests. Shared infrastructure will only handle job orchestration, authorization, rendering, PDF generation, and delivery.

## Implementation Changes

### Report contracts and independent services

- Define a `ReportType` enum and a shared `ReportDefinition` contract describing:
  - Available/default columns
  - Optional sections and charts
  - Supported filters
  - English/French labels
  - Required roles and town scope
- Implement a registry that maps each type to its dedicated service:
  - `MemberDirectoryReportService`
  - `ActivityRegisterReportService`
  - `TownChangeReportService`
  - `MemberAccountReportService`
  - `YearlyActivityReportService`
- Each service independently validates its options, queries MongoDB, computes statistics, and prepares its template view-model.
- Only allow server-declared columns and filters; clients cannot submit arbitrary database fields or HTML.
- Keep generated analytical reports separate from the existing uploaded post-activity reports.

### Initial report definitions

- Member directory:
  - Filters: town, role, gender, JR status, intake status, app-access status, integration/creation date.
  - Selectable fields: name, contacts, gender, birth date/age, town, role, integration date, intake state, and account state.
- Activity register:
  - Filters: date range, town participation, type, status, attendance state.
  - Selectable fields: activity details, dates, host/included towns, status, attendance totals/rate, report-upload state, and notes.
- Town changes:
  - Flatten `transferHistory` into individual rows.
  - Filters: transfer date, source town, destination town, and member.
  - PC scope includes transfers into or out of the PC’s home town.
- Member app-account report:
  - Default inclusion is `account.hasAppAccess = true`.
  - Filters distinguish pending activation, password-change required, active, and revoked accounts.
  - This is a current-state report, not an access audit trail.
- Yearly activity and participation:
  - Requires a year and optional town/type/status filters.
  - Selectable sections include KPI summary, monthly statistics, activity-type breakdown, status breakdown, attendance/participation statistics, charts, and detailed activity appendix.
  - Charts and tables can be enabled independently per generation.

### Puppeteer rendering

- Use a shared lazy Puppeteer browser manager with bounded concurrency, isolated pages, timeouts, browser recovery, and graceful shutdown.
- Use local Handlebars templates, CSS, fonts, and inline SVG charts; PDF rendering must not depend on external network resources.
- Generate print-background A4 PDFs, automatically using landscape orientation for wide tables.
- Apply a text-based professional LRC JRS layout without a logo:
  - Report title and type
  - Selected town and date scope
  - Generated-by name and generation time
  - Page numbers
  - Confidentiality footer
- Support English and French per run, defaulting to the desktop app language.
- Use Cameroon time (`Africa/Douala`) for displayed dates unless explicitly overridden by a future configuration.

### Hybrid processing without a message broker

- Add a `ReportJob` MongoDB collection containing request snapshot, creator, authorized scope, destination, status, progress stage, attempts, lease details, result metadata, expiry, and sanitized failure information.
- Job states: `QUEUED`, `PROCESSING`, `READY`, `FAILED`, and `EXPIRED`.
- A NestJS scheduled worker will:
  - Atomically claim jobs using a lease.
  - Recover jobs whose worker lease expired after a restart.
  - Process one report per server instance by default.
  - Retry transient Puppeteer/storage failures up to two times.
- Reports estimated at 500 rows or fewer will be processed during the creation request when capacity is available.
- Larger reports return immediately as queued jobs and are processed by the same database-backed worker.
- Keep thresholds, concurrency, timeouts, worker enablement, Chrome path, and retention configurable through environment variables.
- This design remains safe if multiple server instances run because only one instance can hold a job lease.

### Delivery and API

Add protected report APIs:

- `GET /reports/definitions` — report types, filters, columns, and sections available to the current user.
- `POST /reports/jobs` — validate and create/generate a report.
- `GET /reports/jobs` — current user’s permitted report history.
- `GET /reports/jobs/:id` — status and result metadata.
- `GET /reports/jobs/:id/download` — authenticated PDF stream.
- `POST /reports/jobs/:id/retry` — retry an eligible failed job.

The creation request includes:

- Report type
- Filters
- Selected columns and sections
- Language
- Delivery mode: `LOCAL_DOWNLOAD` or `GOOGLE_DRIVE`
- Google Drive folder ID when applicable

Delivery behavior:

- Local download:
  - Temporarily store completed queued PDFs in MongoDB GridFS.
  - Retain them for 24 hours, then delete the file and mark the result expired.
  - The server never receives or controls the user’s local filesystem path.
- Google Drive:
  - Upload to the user-selected existing Drive folder.
  - Retain the report until an authorized user deletes it.
  - Record the Drive file ID and report metadata in the job.
- Retain lightweight job metadata for 90 days by default, configurable separately from PDF retention.

### Authorization and desktop experience

- Only AP and PC roles may generate reports.
- AP users can generate national, multi-town, or single-town reports.
- PC users are restricted server-side to their home town:
  - Members/accounts must belong to that town.
  - Activities must involve that town as host, primary, or included town.
  - Transfers must involve that town as source or destination.
- Add a new report-builder area inside the existing desktop “Reports & Analytics” section while preserving the current Drive explorer as a separate tab.
- Builder workflow:
  1. Select report type.
  2. Choose filters.
  3. Select columns, statistics, tables, and charts exposed by that report definition.
  4. Choose English or French.
  5. Choose local download or Google Drive and its destination folder.
  6. Generate and display progress/history.
- Poll queued job status using React Query; pending jobs resume polling after application restart.
- For local delivery, add the Tauri dialog/filesystem capabilities needed to show a native save dialog and write the authenticated PDF response to the chosen path.
- For Drive delivery, reuse the existing folder-selection infrastructure.

## Test Plan

- Unit-test every report service’s filters, selectable fields, aggregations, localization, empty-state behavior, and town authorization.
- Verify member-account reports include only members issued app access and correctly separate active, pending, and revoked accounts.
- Verify transfer-history flattening and participation/attendance calculations.
- Test definition allow-list validation against unknown columns, sections, filters, and report types.
- Test atomic job claiming, lease recovery, retries, concurrent workers, restart recovery, failure handling, and 24-hour cleanup.
- Test immediate and queued generation paths with datasets above and below the threshold.
- Run Puppeteer smoke tests confirming a valid PDF header, expected report text, page headers/footers, wide-table layout, French characters, and selectable yearly charts.
- Add API authorization tests covering AP national access, PC home-town access, cross-town rejection, authenticated downloads, and ownership/history visibility.
- Add desktop tests for report configuration, polling, Drive-folder selection, native local save, errors, and expired downloads.
- Validate Puppeteer and Chrome on the managed Linux deployment environment before rollout.

## Assumptions and Defaults

- Expected reports remain below 5,000 detail rows.
- Default immediate threshold is 500 rows and worker concurrency is one per server instance.
- Local queued PDFs expire after 24 hours; Google Drive reports remain until deleted.
- Charts are optional per generation rather than mandatory.
- No message broker or separate worker service is introduced; MongoDB provides durable coordination.
- Puppeteer’s compatible Chrome is installed during the managed Linux build, with `PUPPETEER_EXECUTABLE_PATH` available as an override.
- CSV/Excel exports, saved reusable report templates, scheduled reports, email delivery, mobile UI, and historical account-access auditing remain outside v1.
