# Extensible PDF Report Engine

## Table of Contents

1. [Purpose and Decisions](#1-purpose-and-decisions)
2. [Architecture and Data Flow](#2-architecture-and-data-flow)
3. [Sample Folder Structure](#3-sample-folder-structure)
4. [Core Contracts](#4-core-contracts)
5. [Independent Report Services](#5-independent-report-services)
6. [Jobs Without a Message Broker](#6-jobs-without-a-message-broker)
7. [Puppeteer Rendering](#7-puppeteer-rendering)
8. [Delivery and API](#8-delivery-and-api)
9. [Desktop Integration](#9-desktop-integration)
10. [Initial Reports](#10-initial-reports)
11. [Security and Configuration](#11-security-and-configuration)
12. [Testing and Delivery](#12-testing-and-delivery)

---

## 1. Purpose and Decisions

Build a NestJS `ReportsModule` using Puppeteer, Handlebars templates, MongoDB-backed jobs, and a desktop report builder. The engine extracts application data into PDF reports while allowing the generator to choose the filters, columns, sections, tables, and charts included in each run.

The first release supports:

1. Member directory
2. Activity register
3. Town-change register
4. Member app-account report
5. Yearly activity and participation report

The following decisions are fixed for v1:

- Each report type owns its service, definition, template, view model, and tests.
- Shared infrastructure handles authorization, jobs, rendering, storage, and delivery only.
- AP users can generate national or town-scoped reports. PC users are restricted to their home town. Members cannot generate reports.
- English and French are selectable per run.
- Yearly charts and tables are independently selectable.
- PDFs use a professional text-based LRC JRS header without a logo.
- Small reports may complete during the creation request. Larger reports use a durable MongoDB job and in-process worker.
- A user chooses local download or Google Drive for every run.
- Local queued artifacts expire after 24 hours. Drive artifacts remain until deleted.
- Existing uploaded post-activity files remain separate from generated analytical reports.
- CSV/Excel export, scheduled reports, saved templates, email delivery, mobile UI, and account-access audit history are outside v1.

## 2. Architecture and Data Flow

```text
Desktop Report Builder
        |
        | POST /reports/jobs
        v
ReportsController -> ReportOrchestratorService -> ReportRegistryService
                            |                         |
                            |                         v
                            |                  ReportGenerator
                            |             (one service per type)
                            |
                +-----------+-----------+
                |                       |
          process now                 QUEUED
          when small                    |
                |                       v
                |              MongoReportWorkerService
                |                atomic job lease
                +-----------+-----------+
                            v
                   Typed report view model
                            v
                  Handlebars -> Puppeteer
                            v
                   PDF Buffer + metadata
                      /             \
                     v               v
              MongoDB GridFS     Google Drive
               24-hour file     selected folder
```

All requests create a `ReportJob`, including immediately generated reports. This gives the desktop one stable contract for creation, polling, history, retry, and download.

Polling replaces a message broker. MongoDB is the source of truth, and atomic leases prevent two application instances from processing the same job.

## 3. Sample Folder Structure

```text
apps/server/
|-- src/
|   |-- database/schemas/
|   |   `-- report-job.schema.ts
|   `-- modules/reports/
|       |-- reports.module.ts
|       |-- reports.controller.ts
|       |-- reports.types.ts
|       |-- dto/
|       |   |-- create-report-job.dto.ts
|       |   `-- report-job-query.dto.ts
|       |-- contracts/
|       |   `-- report-generator.interface.ts
|       |-- registry/
|       |   `-- report-registry.service.ts
|       |-- orchestration/
|       |   |-- report-orchestrator.service.ts
|       |   |-- report-job.service.ts
|       |   `-- report-worker.service.ts
|       |-- rendering/
|       |   |-- puppeteer-pdf.service.ts
|       |   |-- report-template.service.ts
|       |   `-- inline-chart.service.ts
|       |-- storage/
|       |   |-- report-artifact-storage.interface.ts
|       |   |-- gridfs-report-artifact.storage.ts
|       |   `-- drive-report-artifact.storage.ts
|       `-- generators/
|           |-- member-directory/
|           |   |-- member-directory.definition.ts
|           |   |-- member-directory-report.service.ts
|           |   |-- member-directory.view-model.ts
|           |   `-- member-directory-report.service.spec.ts
|           |-- activity-register/
|           |-- town-change/
|           |-- member-account/
|           `-- yearly-activity/
|-- templates/reports/
|   |-- layouts/report-layout.hbs
|   |-- partials/
|   |   |-- report-header.hbs
|   |   `-- data-table.hbs
|   |-- member-directory.hbs
|   |-- activity-register.hbs
|   |-- town-change.hbs
|   |-- member-account.hbs
|   `-- yearly-activity.hbs
`-- test/modules/reports/reports.e2e-spec.ts

packages/shared/src/types/report.interface.ts
packages/client-core/src/hooks/use-reports.ts

apps/desktop/src/features/reports/
|-- components/
|   |-- ReportsFeature.tsx
|   |-- ReportBuilder.tsx
|   |-- ReportFieldSelector.tsx
|   |-- ReportDestinationSelector.tsx
|   `-- ReportJobHistory.tsx
|-- hooks/
|   |-- use-report-builder.ts
|   `-- use-report-download.ts
|-- report-builder.types.ts
`-- index.ts
```

Generator folders do not inherit from a shared base class. They implement a small contract but retain independent query, aggregation, and formatting logic.

## 4. Core Contracts

Shared wire types belong in `packages/shared`. Server-only query and view-model types stay beside their generator.

```typescript
// packages/shared/src/types/report.interface.ts

export enum ReportType {
  MEMBER_DIRECTORY = 'MEMBER_DIRECTORY',
  ACTIVITY_REGISTER = 'ACTIVITY_REGISTER',
  TOWN_CHANGE = 'TOWN_CHANGE',
  MEMBER_ACCOUNT = 'MEMBER_ACCOUNT',
  YEARLY_ACTIVITY = 'YEARLY_ACTIVITY',
}

export enum ReportJobStatus {
  QUEUED = 'QUEUED',
  PROCESSING = 'PROCESSING',
  READY = 'READY',
  FAILED = 'FAILED',
  EXPIRED = 'EXPIRED',
}

export type ReportLanguage = 'en' | 'fr';
export type ReportDestination = 'LOCAL_DOWNLOAD' | 'GOOGLE_DRIVE';

export interface IReportOption {
  id: string;
  label: Record<ReportLanguage, string>;
  defaultSelected?: boolean;
}

export interface IReportDefinition {
  type: ReportType;
  label: Record<ReportLanguage, string>;
  columns: IReportOption[];
  sections: IReportOption[];
  filters: Array<{
    id: string;
    kind: 'date' | 'date-range' | 'select' | 'multi-select' | 'boolean';
    label: Record<ReportLanguage, string>;
    required?: boolean;
  }>;
}

export interface ICreateReportJob {
  reportType: ReportType;
  language: ReportLanguage;
  destination: ReportDestination;
  driveFolderId?: string;
  filters: Record<string, unknown>;
  columns: string[];
  sections: string[];
}

export interface IReportJob {
  id: string;
  reportType: ReportType;
  status: ReportJobStatus;
  progressStage?: string;
  destination: ReportDestination;
  filename?: string;
  createdAt: string;
  completedAt?: string;
  expiresAt?: string;
  failureMessage?: string;
}
```

```typescript
// contracts/report-generator.interface.ts

export interface ReportScope {
  actorId: string;
  role: UserRole;
  allowedTownIds: string[] | 'ALL';
}

export interface NormalizedReportRequest {
  reportType: ReportType;
  language: ReportLanguage;
  filters: Record<string, unknown>;
  columns: string[];
  sections: string[];
}

export interface ReportDocument<TViewModel = unknown> {
  filename: string;
  template: string;
  orientation: 'portrait' | 'landscape';
  viewModel: TViewModel;
}

export interface ReportGenerator<TViewModel = unknown> {
  readonly type: ReportType;
  getDefinition(): IReportDefinition;
  normalize(request: NormalizedReportRequest, scope: ReportScope): NormalizedReportRequest;
  estimateRows(request: NormalizedReportRequest, scope: ReportScope): Promise<number>;
  build(request: NormalizedReportRequest, scope: ReportScope): Promise<ReportDocument<TViewModel>>;
}
```

The registry is the only shared component that knows which service handles a report type:

```typescript
@Injectable()
export class ReportRegistryService {
  private readonly generators = new Map<ReportType, ReportGenerator>();

  constructor(
    memberDirectory: MemberDirectoryReportService,
    activityRegister: ActivityRegisterReportService,
    townChange: TownChangeReportService,
    memberAccount: MemberAccountReportService,
    yearlyActivity: YearlyActivityReportService,
  ) {
    for (const generator of [
      memberDirectory,
      activityRegister,
      townChange,
      memberAccount,
      yearlyActivity,
    ]) {
      if (this.generators.has(generator.type)) {
        throw new Error(`Duplicate report generator: ${generator.type}`);
      }
      this.generators.set(generator.type, generator);
    }
  }

  get(type: ReportType): ReportGenerator {
    const generator = this.generators.get(type);
    if (!generator) throw new BadRequestException('Unsupported report type');
    return generator;
  }

  definitions(): IReportDefinition[] {
    return [...this.generators.values()].map((item) => item.getDefinition());
  }
}
```

## 5. Independent Report Services

This representative service shows the intended boundary. Production code should use the repository's application exceptions and error codes.

```typescript
@Injectable()
export class MemberDirectoryReportService
  implements ReportGenerator<MemberDirectoryViewModel>
{
  readonly type = ReportType.MEMBER_DIRECTORY;

  private readonly allowedColumns = new Set([
    'fullName', 'phoneNumber', 'email', 'gender', 'dateOfBirth',
    'age', 'homeTown', 'role', 'integrationDate', 'intakeStatus',
    'accountStatus',
  ]);

  constructor(
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
  ) {}

  getDefinition(): IReportDefinition {
    return MEMBER_DIRECTORY_DEFINITION;
  }

  normalize(
    request: NormalizedReportRequest,
    scope: ReportScope,
  ): NormalizedReportRequest {
    const columns = request.columns.filter((item) =>
      this.allowedColumns.has(item),
    );
    if (!columns.length || columns.length !== request.columns.length) {
      throw new BadRequestException('Invalid report columns');
    }

    const filters = { ...request.filters };
    if (scope.allowedTownIds !== 'ALL') filters.townIds = scope.allowedTownIds;
    return { ...request, columns, filters };
  }

  estimateRows(request: NormalizedReportRequest, scope: ReportScope) {
    return this.users.countDocuments(this.buildFilter(request, scope)).exec();
  }

  async build(
    request: NormalizedReportRequest,
    scope: ReportScope,
  ): Promise<ReportDocument<MemberDirectoryViewModel>> {
    const rows = await this.users
      .find(this.buildFilter(request, scope))
      .select(this.buildProjection(request.columns))
      .populate('homeTownId', 'name code')
      .sort({ fullName: 1, _id: 1 })
      .lean()
      .exec();

    return {
      filename: this.filename(request),
      template: 'member-directory.hbs',
      orientation: request.columns.length > 7 ? 'landscape' : 'portrait',
      viewModel: {
        columns: this.columnLabels(request.columns, request.language),
        rows: rows.map((user) => this.toRow(user, request.columns)),
        generatedAt: new Date().toISOString(),
      },
    };
  }
}
```

Town restrictions are reapplied inside each generator even after `RolesGuard` has run. This prevents a crafted request body from expanding the authenticated scope.

The yearly service includes only selected sections:

```typescript
const selected = new Set(request.sections);
const monthly = await this.buildMonthlyStatistics(match);

const viewModel: YearlyActivityViewModel = {
  year,
  summary: selected.has('summary') ? await this.buildSummary(match) : undefined,
  monthlyTable: selected.has('monthly-table') ? monthly : undefined,
  monthlyChartSvg: selected.has('monthly-chart')
    ? this.charts.monthlyActivity(monthly)
    : undefined,
  participation: selected.has('participation')
    ? await this.buildParticipationStatistics(match)
    : undefined,
  appendix: selected.has('activity-appendix')
    ? await this.buildActivityRows(match, request.columns)
    : undefined,
};
```

Charts are deterministic inline SVG generated from computed data. Templates do not load Chart.js, fonts, images, or styles from the internet.

## 6. Jobs Without a Message Broker

### Job persistence

```typescript
@Schema(baseSchemaOptions)
export class ReportJob extends BaseDocument {
  @Prop({ required: true, enum: ReportType, index: true })
  reportType: ReportType;

  @Prop({ required: true, enum: ReportJobStatus, index: true })
  status: ReportJobStatus;

  @Prop({ type: Object, required: true }) request: NormalizedReportRequest;
  @Prop({ type: Object, required: true }) scope: ReportScope;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  requestedBy: Types.ObjectId;

  @Prop({ required: true, enum: ['LOCAL_DOWNLOAD', 'GOOGLE_DRIVE'] })
  destination: ReportDestination;

  @Prop() driveFolderId?: string;
  @Prop() progressStage?: string;
  @Prop({ default: 0 }) attempts: number;
  @Prop() leaseOwner?: string;
  @Prop({ type: Date, index: true }) leaseExpiresAt?: Date;
  @Prop() filename?: string;
  @Prop() artifactId?: string;
  @Prop() driveFileId?: string;
  @Prop() failureCode?: string;
  @Prop() failureMessage?: string;
  @Prop({ type: Date }) completedAt?: Date;
  @Prop({ type: Date, index: true }) expiresAt?: Date;
}

export const ReportJobSchema = SchemaFactory.createForClass(ReportJob);
ReportJobSchema.index({ status: 1, createdAt: 1 });
ReportJobSchema.index({ requestedBy: 1, createdAt: -1 });
```

The stored request and scope are immutable snapshots. A queued job cannot gain broader access because the requester submits different filters later.

### Atomic claim and recovery

```typescript
async claimNext(workerId: string): Promise<ReportJobDocument | null> {
  const now = new Date();
  const leaseExpiresAt = new Date(now.getTime() + this.leaseMs);

  return this.jobs.findOneAndUpdate(
    {
      attempts: { $lt: this.maxAttempts },
      $or: [
        { status: ReportJobStatus.QUEUED },
        { status: ReportJobStatus.PROCESSING, leaseExpiresAt: { $lte: now } },
      ],
    },
    {
      $set: {
        status: ReportJobStatus.PROCESSING,
        progressStage: 'extracting-data',
        leaseOwner: workerId,
        leaseExpiresAt,
      },
      $inc: { attempts: 1 },
    },
    { sort: { createdAt: 1 }, returnDocument: 'after' },
  ).exec();
}
```

The worker uses `@Interval`, a local semaphore, and atomic claims. No in-memory array is the source of truth. Expired processing leases are reclaimable after a crash or deployment.

Defaults:

- One active PDF per server instance.
- Immediate processing below 500 estimated rows when capacity is available.
- Two maximum attempts.
- Lease refresh during long extraction or rendering.
- Retry transient browser, Drive, and storage failures only.
- Store sanitized failure messages without stack traces.

## 7. Puppeteer Rendering

```typescript
@Injectable()
export class PuppeteerPdfService implements OnApplicationShutdown {
  private browser?: Browser;
  private launching?: Promise<Browser>;

  async render(
    html: string,
    orientation: 'portrait' | 'landscape',
  ): Promise<Buffer> {
    const browser = await this.getBrowser();
    const page = await browser.newPage();
    try {
      await page.setRequestInterception(true);
      page.on('request', (request) => {
        const url = request.url();
        if (url.startsWith('data:') || url === 'about:blank') request.continue();
        else request.abort();
      });

      await page.setContent(html, {
        waitUntil: 'networkidle0',
        timeout: this.renderTimeoutMs,
      });
      await page.emulateMediaType('print');

      const pdf = await page.pdf({
        format: 'A4',
        landscape: orientation === 'landscape',
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate: this.footerTemplate,
        margin: { top: '18mm', right: '12mm', bottom: '18mm', left: '12mm' },
      });
      return Buffer.from(pdf);
    } finally {
      await page.close().catch(() => undefined);
    }
  }

  private async getBrowser(): Promise<Browser> {
    if (this.browser?.connected) return this.browser;
    this.launching ??= puppeteer.launch({
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
      headless: true,
    });
    this.browser = await this.launching.finally(() => (this.launching = undefined));
    this.browser.once('disconnected', () => (this.browser = undefined));
    return this.browser;
  }

  async onApplicationShutdown(): Promise<void> {
    await this.browser?.close();
  }
}
```

Use `--no-sandbox` only when the managed Linux host requires it and the service already runs in an appropriately isolated environment. Browser arguments must be configuration, not hard-coded unsafe defaults.

### Template examples

```handlebars
{{!-- templates/reports/layouts/report-layout.hbs --}}
<!doctype html>
<html lang="{{language}}">
  <head>
    <meta charset="utf-8" />
    <style>{{{reportCss}}}</style>
  </head>
  <body>
    <header class="report-header">
      <p class="organization">LRC JRS</p>
      <h1>{{title}}</h1>
      <p>{{scopeLabel}} · {{periodLabel}}</p>
      <p>{{generatedByLabel}}: {{generatedBy}}</p>
    </header>
    <main>{{{body}}}</main>
  </body>
</html>
```

```handlebars
{{!-- templates/reports/member-directory.hbs --}}
<table>
  <thead>
    <tr>{{#each columns}}<th>{{this.label}}</th>{{/each}}</tr>
  </thead>
  <tbody>
    {{#each rows}}
      <tr>{{#each ../columns}}<td>{{lookup ../this this.id}}</td>{{/each}}</tr>
    {{else}}
      <tr><td colspan="{{columns.length}}">{{emptyMessage}}</td></tr>
    {{/each}}
  </tbody>
</table>
```

Triple-brace output is allowed only for trusted application CSS, rendered report bodies, and sanitized application-generated SVG. User and database values use escaped Handlebars expressions.

## 8. Delivery and API

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/reports/definitions` | Options available to the current role |
| `POST` | `/reports/jobs` | Validate and create a report job |
| `GET` | `/reports/jobs` | List permitted report history |
| `GET` | `/reports/jobs/:id` | Read job status and result metadata |
| `GET` | `/reports/jobs/:id/download` | Stream an authenticated PDF artifact |
| `POST` | `/reports/jobs/:id/retry` | Retry a permitted failed job |

```typescript
@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
@Authorize({ roles: [UserRole.AP, UserRole.PC], action: 'read' })
export class ReportsController {
  constructor(private readonly reports: ReportOrchestratorService) {}

  @Get('definitions')
  definitions(@CurrentUser() user: IAuthUser) {
    return this.reports.getDefinitions(user);
  }

  @Post('jobs')
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateReportJobDto, @CurrentUser() user: IAuthUser) {
    return this.reports.create(dto, user);
  }

  @Get('jobs/:id/download')
  async download(
    @Param('id') id: string,
    @CurrentUser() user: IAuthUser,
    @Res() response: Response,
  ) {
    const artifact = await this.reports.openDownload(id, user);
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(artifact.filename)}"`,
    );
    artifact.stream.pipe(response);
  }
}
```

The download endpoint uses the Express response directly so the global JSON response interceptor does not wrap the PDF.

For `LOCAL_DOWNLOAD`:

- Store immediate and queued PDFs in a dedicated GridFS bucket.
- Stream through the authenticated download endpoint.
- Expire the artifact 24 hours after completion.
- Run hourly cleanup and mark expired jobs `EXPIRED`.

For `GOOGLE_DRIVE`:

- Validate the selected folder through the existing document-storage provider.
- Upload with `application/pdf` and a sanitized filename.
- Persist the Drive file ID and link on the job.
- Keep the file until an authorized user deletes it.
- Never write generated report metadata into `Activity.report` or `Activity.reports`.

Retain lightweight job metadata for 90 days by default.

## 9. Desktop Integration

Change Reports & Analytics into a `ReportsFeature` with three views:

- **Generate report:** dynamic form driven by `/reports/definitions`.
- **Report history:** queued, active, ready, failed, and expired jobs.
- **Drive documents:** the existing `DriveExplorerFeature` unchanged.

The builder selects report type, filters, fields, sections, language, and destination. React Query polls only non-terminal jobs:

```typescript
export function useReportJob(jobId?: string) {
  return useQuery({
    queryKey: queryKeys.reports.job(jobId ?? ''),
    queryFn: () => http.get<IReportJob>(`/reports/jobs/${jobId}`),
    enabled: Boolean(jobId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'QUEUED' || status === 'PROCESSING' ? 2_000 : false;
    },
  });
}
```

The local path is selected only after the server reports `READY`; the server never receives a desktop filesystem path.

```typescript
import { save } from '@tauri-apps/plugin-dialog';
import { writeFile } from '@tauri-apps/plugin-fs';

export async function saveReportLocally(job: IReportJob): Promise<void> {
  const target = await save({
    defaultPath: job.filename ?? 'lrc-jrs-report.pdf',
    filters: [{ name: 'PDF document', extensions: ['pdf'] }],
  });
  if (!target) return;

  const response = await authenticatedFetch(`/reports/jobs/${job.id}/download`);
  if (!response.ok) throw new Error('Report download failed');
  await writeFile(target, new Uint8Array(await response.arrayBuffer()));
}
```

This requires the Tauri dialog and filesystem plugins, Rust registration, and narrowly scoped save/write permissions in the desktop capability file.

## 10. Initial Reports

### Member directory

- Filters: town, role, gender, JR status, intake status, app-access state, integration date, and creation date.
- Fields: name, contacts, gender, birth date/age, town, role, integration date, intake state, and account state.

### Activity register

- Filters: date range, participating town, activity type, status, and attendance state.
- Fields: activity details, dates, host/included towns, status, attendance totals/rate, uploaded-report state, and notes.
- Town scope follows the existing rule: host, primary, or included town.

### Town-change register

- Flatten each `User.transferHistory` entry into one row.
- Filters: transfer date, source town, destination town, and member.
- Resolve stored town IDs to current names while retaining IDs in the view model.

### Member app-account report

- Default filter: `account.hasAppAccess = true`.
- Optional statuses: pending activation, password change required, active, and revoked.
- This is a current-state roster of people issued an account, not an audit log.

### Yearly activity and participation report

- Required filter: year.
- Optional filters: town, activity type, and status.
- Sections: KPI summary, monthly table/chart, type breakdown, status breakdown, participation statistics/chart, and activity appendix.
- Participation data comes from attendance records and distinguishes member and guest attendance when stored data permits it.

## 11. Security and Configuration

- Build `ReportScope` exclusively from the authenticated user.
- Reapply town scope inside every generator query.
- AP scope is `ALL`, optionally narrowed by filters.
- PC members/accounts must belong to the home town; activities must involve it; transfers must originate from or arrive in it.
- Validate IDs before constructing `ObjectId` values.
- Allow-list columns, filters, sections, sorts, and templates.
- Escape database and user values in HTML and block outbound browser requests.
- Authenticate GridFS and Drive downloads and verify job visibility before streaming.
- Sanitize filenames and failure messages; never return stack traces or credentials.

Add validated configuration and document it in `apps/server/.env.example`:

```dotenv
REPORT_WORKER_ENABLED=true
REPORT_WORKER_CONCURRENCY=1
REPORT_WORKER_POLL_MS=2000
REPORT_JOB_LEASE_MS=120000
REPORT_MAX_ATTEMPTS=2
REPORT_IMMEDIATE_ROW_THRESHOLD=500
REPORT_RENDER_TIMEOUT_MS=60000
REPORT_LOCAL_RETENTION_HOURS=24
REPORT_METADATA_RETENTION_DAYS=90
PUPPETEER_EXECUTABLE_PATH=
```

The managed Linux deployment installs Chromium dependencies for the Puppeteer version pinned in `apps/server/package.json`. Before changing Turbo configuration or commands, consult the installed package's bundled documentation as required by `AGENTS.md`.

## 12. Testing and Delivery

### Test plan

- Unit-test every generator's definitions, filters, projections, fields, sections, language, empty state, filename, and orientation.
- Verify AP/PC scope, including crafted cross-town requests.
- Verify account inclusion, transfer flattening, activity statistics, and participation calculations.
- Test registry duplication and unknown types, template escaping, and safe SVG handling.
- Test competing workers, lease recovery, immediate/queued paths, retries, cleanup, Drive upload, and browser restart.
- Test API validation, authorization, history, retry, binary download, and JSON-interceptor bypass.
- Smoke-test PDF signature, text, French characters, headers, footers, page numbers, wide tables, and optional charts.
- Test desktop polling, restart recovery, folder selection, and local save success/cancellation/errors.
- Run Puppeteer on the managed Linux deployment image before release.

### Implementation phases

1. Shared contracts, DTOs, definitions endpoint, registry, and authorization scope.
2. Handlebars loader, common layout, Puppeteer lifecycle, and PDF smoke test.
3. Job schema, atomic worker, leases, retries, progress, and cleanup.
4. Authenticated GridFS download and Google Drive delivery.
5. Implement the five isolated report generators one at a time.
6. Build desktop definitions, builder, polling, history, Drive selection, and Tauri save flow.
7. Validate Linux Chromium, operational limits, failure handling, and end-to-end tests.

### Acceptance criteria

- AP can generate each report nationally or for selected towns.
- PC cannot generate or download data outside the home-town scope.
- Users can choose allowed columns and sections per run.
- Yearly charts and tables can be independently enabled.
- English and French render correctly without external assets.
- Small reports finish immediately when capacity permits; queued reports survive restarts.
- Multiple server instances cannot process the same job concurrently.
- Ready reports save to a chosen local path or chosen Drive folder.
- Local artifacts expire after 24 hours; Drive reports remain until deleted.
- Each report can change independently without modifying another report service.
- Existing activity-report uploads and Drive explorer behavior remain intact.
