# Desktop Refactoring Map — Phase 1 Audit

Companion to `desktop.cleanup.md`. This document inventories the current state of
`apps/desktop/src` and defines the shared abstractions, consumers, and migration
order for Phases 2–9. **No code has been changed.**

Working rules in force: preserve behavior; files < 600 lines; presentation
separate from logic; reuse existing shared abstractions; desktop-wide constants
and domain-choice enums live under `src/constants/`; env vars only via a future
config service with no fallbacks; all user-facing text translation-ready.

---

## 1. Oversized Files (>600 lines)

| File | Lines | Mixed concerns (presentation + logic) | Suggested Phase 5 split |
|---|---|---|---|
| `features/drive/DriveExplorerFeature.tsx` | 1921 | Folder tree state, upload state machine, drag/drop, folder/file CRUD modals, report list, preview wiring | `hooks/use-drive-explorer.ts` (state + mutations), `components/` for upload modal, folder modal, file table/grid |
| `features/activities/components/ActivityAttendanceRoster.tsx` | 1708 | Member/guest attendance state, snapshot diffing, lock/unlock modals, add-guest form, search/filter | `hooks/use-attendance-roster.ts`, `components/` per tab (members tab, guests tab, lock/unlock dialogs) |
| `features/activities/components/ActivityDetailPage.tsx` | 1299 | Tab state + gating logic, reports list, history timeline, action menu, lock prompt | `hooks/use-activity-detail.ts`, tab panels as separate components |
| `features/members/components/MemberDetailPage.tsx` | 1134 | Detail tab state, copy-to-clipboard, transfer/change-PC modals, attendance & access tabs inline | `hooks/use-member-detail.ts`, extract tab panels |
| `components/DatePicker.tsx` | 967 | Three pickers (`DatePicker`, `MonthYearPicker`, `DateTimePicker`) + month/day name tables + trigger | Split into `date-picker/`, `month-year-picker.tsx`, `date-time-picker.tsx`; move name tables to `shared/date` |
| `features/members/components/MemberAttendanceHistoryTab.tsx` | 900 | Filter/search/sort state + rendering |
| `features/notifications/NotificationsFeature.tsx` | 751 | Category/town/search filtering, tabs, notification item rendering, socket-driven refresh | `hooks/use-notification-filters.ts`, `components/NotificationListItem.tsx` |
| `features/activities/components/ActivityFormModal.tsx` | 742 | ~15 form field states, dirty-check memo, status computation, town multi-select | `hooks/use-activity-form.ts`, field components |
| `features/members/components/IntakeReviewsTab.tsx` | 701 | Search/gender/sort filters, approve/reject modal state, feedback banners | `hooks/use-intake-reviews.ts` |
| `components/notifications/NotificationBell.tsx` | 685 | Popover state, tabs, notification rendering, socket subscription | Extract `NotificationList`/`NotificationItem` |
| `features/activities/components/ActivityReportUploadModal.tsx` | 647 | File selection, folder select, upload progress, report delete | `hooks/use-report-upload.ts` |
| `features/members/components/IntakeLinksModal.tsx` | 628 | Create/list tabs, copy-to-clipboard, WhatsApp deep links | Extract tab panels |

Near-limit files worth watching (500–600): `Sidebar.tsx` (532),
`ChangeTownPcModal.tsx` (526), `MemberTableView.tsx` (508),
`ActivityHistoryTimeline.tsx` (503), `ManageAccessModal.tsx` (469).

---

## 2. Environment Variable Access

All access is via `import.meta.env` / `process.env`. **No `dotenv` files exist
beyond `.env.example`.** `vite.config.ts` `define`s `process.env.NODE_ENV` and
`__DEV__` at build time; `main.tsx` additionally writes `window.process.env`
at runtime (verify whether any dependency still needs this before removing).

| Variable | Location(s) | Required? | Notes / proposed config key |
|---|---|---|---|
| `VITE_API_URL` | `App.tsx:21`, `DriveFilePreviewModal.tsx:36` | Yes | **Conflicting fallbacks**: `:3000/api` vs `:3500/api`. Must be reconciled in Phase 3 — one canonical value, no fallback. |
| `VITE_INTAKE_URL` | `IntakeLinksModal.tsx:75` | Optional | Web intake app URL for generated links. |
| `VITE_SENTRY_DSN` / `VITE_SENTRY_FRONTEND_DSN` | `core/sentry.ts:13` | Optional | Two names for the same value — pick canonical in config service. |
| `VITE_SENTRY_ENVIRONMENT` | `core/sentry.ts:24` | Optional | Falls back to `import.meta.env.MODE`. |
| `VITE_APP_ENV` | declared in `vite-env.d.ts`, `.env.example` | — | **Declared but never read** — dead declaration or missing usage; verify. |
| `import.meta.env.DEV` / `.MODE` | `main.tsx`, `App.tsx`, `Header.tsx`, `DashboardLayout.tsx`, `Sidebar.tsx`, `LoginScreen.tsx` (6 files) | Build-time | Route through `desktopConfig.isDev` in Phase 3. |

**Phase 3 target** (`src/config/desktop.config.ts`):

```ts
const requireEnv = (key: string): string => {
  const value = import.meta.env[key];
  if (!value) throw new Error(`Missing required env var: ${key}`);
  return value;
};

export const desktopConfig = {
  apiUrl: requireEnv('VITE_API_URL'),
  intakeUrl: import.meta.env.VITE_INTAKE_URL as string | undefined,
  sentryDsn:
    (import.meta.env.VITE_SENTRY_DSN as string | undefined) ??
    (import.meta.env.VITE_SENTRY_FRONTEND_DSN as string | undefined),
  sentryEnvironment: import.meta.env.VITE_SENTRY_ENVIRONMENT as
    | string
    | undefined,
  isDev: import.meta.env.DEV,
} as const;
```

Consumers to migrate: `App.tsx`, `main.tsx`, `core/sentry.ts`,
`DriveFilePreviewModal.tsx`, `IntakeLinksModal.tsx`, `Header.tsx`,
`DashboardLayout.tsx`, `Sidebar.tsx`, `LoginScreen.tsx`.

---

## 3. Constants, Enums, and Fixed-Choice Unions Outside `constants/`

`src/constants/` currently contains only `version.ts`. `@jrs/shared` already
exports domain enums (`ActivityStatus`, `ActivityType`, `UserRole`) — reuse
those; do not redeclare.

| Definition | File:line | Kind | Proposed home |
|---|---|---|---|
| `ViewMode = 'table' \| 'grid'` | `MemberFilterToolbar.tsx:14` | union | `constants/enums/view-mode.ts` → `ViewMode` enum (or shared `TableGridViewMode`) |
| `ActivityViewMode = 'table' \| 'grid' \| 'calendar'` | `ActivityFilterToolbar.tsx:19` | union | `constants/enums/view-mode.ts` → `ActivityViewMode` |
| `TransferViewMode = 'table' \| 'grid'` | `TransferFilterToolbar.tsx:12` | union | same as `ViewMode` — **duplicate definition** |
| inline `'grid' \| 'table'` | `DriveExplorerFeature.tsx:95` | union | same |
| `DirectionFilter = 'ALL' \| 'INBOUND' \| 'OUTBOUND'` | `TransferFilterToolbar.tsx:13` | union | `constants/enums/transfer-direction.ts` (feature-scoped but fixed-choice) |
| `AccountStateFilter = 'ALL' \| 'ACTIVE' \| 'PENDING' \| 'REVOKED'` | `AccessFilterToolbar.tsx:12` | union | `constants/enums/account-state.ts` |
| `CategoryFilter` (6 members) | `NotificationsFeature.tsx:40` | union | `constants/enums/notification-category.ts` |
| `MemberSubTab = 'directory' \| 'access' \| 'reviews'` | `MembersFeature.tsx:36` | union | `constants/enums/member-sub-tab.ts` |
| `ActivitySubView`, `ActivityDetailTab`, detail-tab literals | `ActivitiesFeature.tsx:30`, `ActivityDetailPage.tsx:71` | unions | `constants/enums/activity-view.ts` |
| `'members' \| 'guests'`, `'all' \| 'unread'`, `'create' \| 'list'`, `'days' \| 'months' \| 'years'`, `'HOME' \| 'EXTERNAL'`, `'NEWEST' \| 'OLDEST'`, `'MALE' \| 'FEMALE'` | `ActivityAttendanceRoster.tsx:103`, `NotificationsFeature.tsx:54`, `NotificationBell.tsx:85`, `IntakeLinksModal.tsx:44`, `DatePicker.tsx:280`, `MemberAttendanceHistoryTab.tsx:166`, `IntakeReviewsTab.tsx:60,63` | unions | `constants/enums/` per domain |
| `UserAvatarSize` | `components/UserAvatar.tsx:3` | union | `constants/enums/avatar-size.ts` or keep component-local (single consumer file, exported type) |
| `PeriodMode = 'all' \| 'year' \| 'month'` | `components/DatePeriodFilter.tsx:24` | union | `constants/enums/period-mode.ts` |
| `AgeCategory` | `member-ui.utils.ts:19` | union | `constants/enums/age-category.ts` |
| `TransferDirection` | `transfer-ui.utils.ts:14` | union | `constants/enums/transfer-direction.ts` (merge with `DirectionFilter` — overlapping domain) |

**Color/theme literals**: ~3,800 hardcoded hex classes across `src` — top
values `#8a726a` (675), `#b85028` (647), `#e8e1dd` (608), `#1e1b19` (533),
`#faf2ee` (468), `#57423b` (258), `#f4ece9` (214), `#486b52` (136),
`#ba1a1a` (133), `#ffdbcf` (98), `#fff2ee` (87), `#ffdad6` (83), `#2c4e37` (78),
`#c2e9ca` (76). → `constants/colors.ts` with semantic names
(e.g. `colors.brand.primary`, `colors.surface.muted`, `colors.text.primary`)
mapped to Tailwind arbitrary values or CSS variables in Phase 4.

---

## 4. Duplicated Functions and Util Modules

| Function / module | Locations | Consumers | Proposal |
|---|---|---|---|
| Search-input block (icon + input + clear button, identical classes) | `MemberFilterToolbar`, `ActivityFilterToolbar`, `TransferFilterToolbar`, `AccessFilterToolbar`, `IntakeReviewsTab`, `MemberAttendanceHistoryTab`, `NotificationsFeature` | 7 | `components/SearchInput.tsx` |
| View-mode segmented control (`table`/`grid`/`calendar` icon buttons) | `MemberFilterToolbar`, `ActivityFilterToolbar`, `TransferFilterToolbar`, `DriveExplorerFeature` | 4 | `components/ViewModeSwitcher.tsx` |
| Filter-toolbar shell (white card, left filters / right actions) | 4 toolbars above | 4 | `components/FilterToolbar.tsx` (shell + slots) |
| Stats card shell (icon box, uppercase label, big value, footer strip) | `MemberStatsOverview`, `ActivityStatsOverview`, `TransferStatsOverview` (near-identical); `AccessStatsOverview` (variant layout: label-top, progress bar) | 4 | `components/StatsCard.tsx` + `StatsOverviewGrid.tsx`; keep `AccessStatsOverview` variant via props or accept visual delta |
| Delete-confirm dialog (overlay + warning header + info card + cancel/delete footer) | `DeleteActivityDialog`, `DeleteMemberDialog` — **near line-for-line identical** | 2 (+ pattern reusable for future destructive actions) | `components/ConfirmDestructiveDialog.tsx` |
| Modal overlay boilerplate (`fixed inset-0 z-50 … backdrop-blur`) | 30 files match `fixed inset-0` | ~28 modals/overlays | `components/AppModal.tsx` foundation (Phase 5) — verify each modal's unique behaviors (ESC, scroll-lock, click-outside) before migrating |
| Initials computation | `UserAvatar.tsx:37-48` (inline), `member-ui.utils.ts:getInitials` (marked unused), `dashboard.utils.ts:getUserInitials` (marked unused) | 1 real | Consolidate into `shared/formatting/get-initials.ts`; delete the two dead exports |
| Date formatting | 47 `toLocaleDateString`/`toLocaleTimeString`/`Intl.DateTimeFormat` call sites across ~30 files; inconsistent locales `'en-GB'`, `'fr-FR'`, `'en-US'`, `undefined` | see §6 | `shared/date/` modules (Phase 7) |
| `formatActivityDate/Time/Range`, `getActivityTypeConfig`, `getActivityStatusConfig`, `isActivityStarted`, `getActivityTurnoutStats` | `features/activities/utils/activity-ui.utils.ts` | 12 consumer files | Already shared within feature; generalize date fns into `shared/date`, keep badge-config fns feature-local or move to `shared/ui-config` if a second domain needs the pattern |
| `formatCameroonPhone`, `formatCameroonPhoneInput`, `getCleanDigitsForWhatsApp`, `extractCameroonLocalDigits` | `member-ui.utils.ts` | 20+ consumer files (members, transfers, access, activities, dashboard) | Genuinely cross-feature — move to `shared/formatting/phone.ts` in Phase 4 |
| `calculateAge`, `getAgeCategory` | `member-ui.utils.ts` | members feature + `ActivityAttendanceRoster` | Move with phone utils or `shared/date` (age is date logic) |
| `formatTransferDate` | `transfer-ui.utils.ts:65` | transfers views | Duplicate of generic date formatting → `shared/date` |
| `formatDashboardDate` | `dashboard.utils.ts:27` | effectively unused (`fallow-ignore` marker) | Delete or fold into `shared/date` |
| Client-side filter+paginate pattern | `TransfersFeature` (lines 120-175), `AccessFeature` (105-130), `MemberAttendanceHistoryTab` (235-310), `IntakeReviewsTab` (76+) | 4 | `shared/filtering/` predicates + `useClientPagination` (Phase 6) |
| `hasActiveFilters` + `handleClearFilters` + `setPage(1)` reset wiring | `MembersFeature`, `ActivitiesFeature`, `TransfersFeature`, `AccessFeature` | 4 | `useFilterState` hook (Phase 6) |
| Tab bar (segmented pill buttons) | `MembersFeature` sub-tabs, `ActivityDetailPage` tabs, `NotificationsFeature` all/unread, `ActivityAttendanceRoster` members/guests, `IntakeLinksModal` create/list | 5 | `components/SegmentedTabs.tsx` (Phase 5) |
| Page header (title + subtitle + optional actions) | `MembersFeature:176-272`, `ActivitiesFeature:282-294`, `TransfersFeature:272-284`, `AccessFeature:206-216`, `DashboardLayout/Header` | 4-5 | `components/PageHeader.tsx` (Phase 5) |

**Already shared — do not duplicate:** `CustomSelect` (18 consumers),
`EmptyState` (18), `PaginationControl` (9), `StatsOverviewSkeleton`,
`skeletons/*`, `ErrorBoundary`, `ToastContainer`, `UserAvatar`,
`DatePeriodFilter`, `DatePicker`/`MonthYearPicker`/`DateTimePicker`,
`use-click-outside` hook (only `DatePicker` consumes it — most modals
re-implement outside-click/ESC inline; candidate for wider adoption).

---

## 5. Shared UI Pattern Inventory — Confirmed Consumers

| Pattern | Consumers | Differences to preserve |
|---|---|---|
| **Filter toolbar** | `MemberFilterToolbar` (177 ln), `ActivityFilterToolbar` (245), `TransferFilterToolbar` (171), `AccessFilterToolbar` (161) | Members: JR toggle + reviews badge + register CTA; Activities: `DatePeriodFilter` + type/status selects + clear btn + 3-mode switcher; Transfers: town + direction selects; Access: state + role selects, **no view switcher**, two CTAs. Access also lacks `canWrite` gating inside (passed `isPrivileged`). |
| **Stats overview** | `MemberStatsOverview` (172), `ActivityStatsOverview` (146), `TransferStatsOverview` (170), `AccessStatsOverview` (144) | First three share identical card markup; Access uses alternate layout (label-top, progress bar, own skeleton). Loading: 3 use `StatsOverviewSkeleton`, Access inlines its own skeleton. |
| **Table view** | `MemberTableView` (508), `ActivityTableView` (428), `TransferTableView` (371), `AccountsDirectoryTable` (461) | All accept `{items, isLoading, total, page, limit, onPageChange, hasActiveFilters, onClearFilters}` + feature columns/actions. Foundation: shared table shell + `EmptyState` + `PaginationControl`. |
| **Card grid view** | `MemberCardGridView` (412), `ActivityCardGridView` (427), `TransferCardGridView` (242) | Same props shape as table views; card content is feature-specific. |
| **Calendar view** | `ActivityCalendarView` (450) only | Single consumer — keep feature-local; do not abstract prematurely. |
| **Multi-view switch** | members (table/grid), activities (table/grid/calendar), transfers (table/grid), drive (grid/table) | Activities adds calendar; drive defaults to grid. `ViewModeSwitcher` must accept arbitrary mode list. |
| **Modals/dialogs** | ~20 `*Modal.tsx`, 3 `*Dialog.tsx` | All hand-roll overlay. Delete-confirm pair is the strongest extraction candidate; generic `AppModal` shell benefits all but must preserve per-modal ESC/backdrop/scroll behavior. |
| **Forms** | `MemberModalFormFields` (381), `ActivityFormModal`, `InitiateTransferModal`, `RegisterMemberModal`, `EditMemberModal`, `EditApproveIntakeModal`, auth screens | Common: labeled inputs, phone field w/ Cameroon formatting, password requirements, submit/cancel footer. `MemberModalFormFields` already factored for members — evaluate reuse for transfer/access modals before creating new primitives. |
| **Tabs** | §4 row above — 5 implementations | Two visual variants: pill segmented control (members sub-tabs, attendance roster, intake links) vs. underline tabs (activity detail, notifications). |
| **Page header** | 4 feature headers + dashboard `Header` | Consistent title/subtitle pattern; members adds sub-tab switcher inside header row. |

---

## 6. Filtering & Query Behavior Comparison

| Screen | State shape | Server vs client filtering | Defaults | Reset behavior | Serialization |
|---|---|---|---|---|---|
| Members directory | `search`, `roleFilter('all')`, `isJrOnly`, `viewMode`, `page` | Server (`useMembersQuery` params) | `viewMode='table'`, `page=1`, `limit` 10 table / 12 grid | `handleClearFilters` resets all + `page=1`; every filter change also resets `page=1` | None (in-memory only) |
| Activities | `search`, `year` (**default 2026**), `month`, `activityType`, `status`, `viewMode`, `page` | Server query params; **client re-filters `status` again** (`ActivitiesFeature.tsx:236-239`) — redundant double-filter to verify | `year=2026` (not "all"!), `viewMode='table'` | `handleClearFilters` resets `year=2026` (not undefined) — **inconsistent with DatePeriodFilter's "All Time"** | None |
| Transfers | `search`, `townFilter('ALL')`, `directionFilter('ALL')`, `viewMode`, `page` | **Fully client-side** (`filteredTransfers` useMemo over `limit:500` query) + manual pagination slice | `viewMode='table'`, `page=1` | `handleClearFilters` | None |
| Access | `search`, `stateFilter('ALL')`, `roleFilter('ALL')`, `page` | Hybrid: server gets `search/role/hasAppAccess`, `stateFilter` applied client-side over `limit:50` fetch | `limit=10` fixed (no grid mode) | `handleClearFilters` | None |
| Notifications | `activeTab('all'/'unread')`, `selectedCategory('ALL')`, `selectedTownFilter('ALL')`, `searchQuery` | Server `unreadOnly` param; category/town/search client-side | `activeTab='all'` | Manual per-filter clears; no unified reset | None |
| MemberAttendanceHistoryTab | `searchQuery`, `statusFilter`, `scopeFilter`, `selectedHubFilter`, `filterYear`, `filterMonth`, `page` | Client-side over fetched history | `PAGE_SIZE=10` | Per-filter | None |
| IntakeReviewsTab | `searchQuery`, `genderFilter('ALL')`, `sortOrder('NEWEST')` | Client-side | — | Per-filter | None |

**Key inconsistencies for Phase 6:**
- Two filter-value conventions: `'all'`/`'ALL'` sentinel vs `undefined` (activities uses `undefined` for "no period" but `'all'` for type/status).
- Activities defaults `year=2026` while its clear-filter keeps `2026` — "All Dates" in `DatePeriodFilter` sets `undefined`, producing a third state.
- Pagination is server-side in members/activities but client-side slice in transfers/access/attendance-history.
- `limit` varies by viewMode in members/activities (`12` grid vs `10` table); fixed elsewhere.
- No URL or persistence serialization anywhere — Phase 6 "where applicable" resolves to: not applicable, document decision.

**Proposed model** (Phase 6):

```ts
// src/shared/filtering/use-filter-state.ts
interface FilterState<F extends Record<string, unknown>> {
  search: string;
  filters: F;
  viewMode: ViewMode;
  page: number;
}
function useFilterState<F>(initial: { filters: F; viewMode?: ViewMode }) {
  // returns { state, setSearch, setFilter(key, value), setViewMode, reset, isFiltered, page, setPage }
  // every mutator resets page to 1 — codifies the repeated pattern
}
```

Feature predicates (e.g., transfer direction matching, notification
category/entityType matching, access account-state derivation
`isRevoked`/`isTemporaryPassword`) stay feature-owned as adapter functions.

---

## 7. Date Handling Catalog

`@jrs/shared` `DateUtil` exists (parse/toIso/add/subtract/isExpired/utcMonthRange/
utcYearRange) but has **zero consumers in `apps/desktop`** — desktop uses raw
`new Date()` + `toLocaleDateString` everywhere. No date library dependency.

| Operation | Count / locations | Notes |
|---|---|---|
| `toLocaleDateString` display | ~30 call sites (see §1 grep list) | Locales mixed: `'en-GB'` (transfer-ui, MemberDetailPage ×4, MemberAttendanceHistoryTab, MemberCardGridView), `'fr-FR'` hardcoded (UpcomingBirthdaysCard, DashboardHeroChartCard ×2, UpcomingActivitySpotlightCard), `undefined` (most others), `formatDashboardDate` maps `fr→fr-FR`/`en→en-US` |
| `toLocaleTimeString` | `activity-ui.utils.ts:167`, others | `hour12:false` convention in activity utils |
| `Intl.DateTimeFormat` | `dashboard.utils.ts:32` | Only centralized-ish formatter, unused |
| Parse/compare | `isActivityStarted`, `getTimeUntilStart`, TransfersFeature sort (113-115), AttendanceTrendCard, calendar grouping in `ActivityCalendarView`, `DatePicker` internals | NaN-guard pattern repeated (`Number.isNaN(d.getTime())`) in activity-ui utils |
| Range/period | `DatePeriodFilter` (year/month model), `DatePicker` `formatDateString`, `DateUtil.utcMonthRange/utcYearRange` (unused) | `DatePeriodFilter` hardcodes `new Date(2026, i, 1)` for month names and defaults `availableYears=[2026,2025,2024]` |
| Age calculation | `member-ui.utils.ts:calculateAge` | Local-time based; used by JR eligibility logic |

**Phase 7 proposal** — `src/shared/date/`:

```ts
// parse.ts — safeParse(value): Date | null  (replaces repeated NaN guards; DateUtil.parse throws)
// format.ts — formatDate(value, opts?: { locale?, style?: 'short'|'long'|'dateTime'|'monthYear' })
//            resolve locale from i18n.language (fr→fr-FR, en→en-GB) — kills hardcoded 'fr-FR'/'en-GB'
// ranges.ts — isSameDay, isToday, dateRangeLabel(start, end) (generalize formatActivityDateRange)
// period.ts — Period { year?, month? } model + labels, consumed by DatePeriodFilter & feature filters
```

Decision needed in Phase 7: adopt `DateUtil` from `@jrs/shared` for arithmetic
(parse/add/range) and keep locale formatting desktop-local, vs. extending
`DateUtil`. Recommendation: reuse `DateUtil` for arithmetic, new
`shared/date/format.ts` for locale-aware display.

---

## 8. Raw User-Facing Strings (i18n gaps)

`useTranslation` from `@jrs/client-core` is used pervasively, but these bypass
it (Phase 8 scope; locale files live in `packages/client-core/src/i18n/locales/`):

- `components/DatePeriodFilter.tsx` — "Month", "Year", "All Time",
  "Reset to All", "Filter active", "Showing all time", "Select Period",
  `title="Clear period filter"`, `title="Previous year"`, `title="Next year"`
- `components/DatePicker.tsx` — `title="Clear"` + month/day name tables are
  hardcoded EN/FR arrays (lines 19-80) instead of locale-driven formatting
- `MemberFilterToolbar.tsx` — `title="Clear search"`, `<span>Reviews</span>`,
  reviews-count title template
- `ActivityFilterToolbar.tsx`, `TransferFilterToolbar.tsx`,
  `AccessFilterToolbar.tsx` — `title="Clear search"` ×3
- `AccessFilterToolbar.tsx` — role labels `'Youth Member'`, `'AP'`, `'PC'`
  hardcoded (lines 71-79); `|| 'All App Accounts'` fallback strings
- `AccessStatsOverview.tsx` — `'(48h expiry)'` hardcoded (line 118)
- `ActivityStatsOverview.tsx` — "Recorded community cycle", "Scheduled",
  "Sessions", "Archived & audited logs", "Turnout Rate", "Guests reached",
  "Turnout tracked across community" — all raw JSX text
- `DeleteMemberDialog.tsx` — "Member deactivation confirmation",
  `Role:`, `Phone:`, `'Deactivating...'`
- `MemberStatsOverview.tsx` — `` `${activePcCount} active in ${hubName}` ``
- `transfer-ui.utils.ts` — `'Recent'` fallback, `'Mbr'/'Gst'` abbreviations in
  activity-ui `breakdownLabel`
- `title=`/`aria-label=`/`placeholder=` literals: ~35 sites listed in audit
  (PdfViewer controls, DriveFilePreviewModal, IntakeLinksModal tooltips,
  NotificationBell aria-labels, LanguageToggle — LanguageToggle's are
  intentionally bilingual, verify before changing)
- Raw JSX text concentrated in: `DriveExplorerFeature` (16),
  `MemberAttendanceHistoryTab` (10), `MemberDetailPage` (7),
  `DashboardHeroChartCard` (7), `AttendanceTrendCard` (7),
  `ActivityFormModal` (7), dashboard cards (~20 total)

---

## 9. Proposed Shared Abstractions (all have ≥2 confirmed consumers)

| # | Abstraction | Target location | Consumers | Phase |
|---|---|---|---|---|
| 1 | `desktopConfig` env service | `src/config/desktop.config.ts` | 9 files (§2) | 3 |
| 2 | `requireEnv`/`optionalEnv` helpers | same file | internal | 3 |
| 3 | `ViewMode`/`ActivityViewMode`/… enums | `src/constants/enums/*.ts` | §3 table | 4 |
| 4 | `colors.ts` semantic palette | `src/constants/colors.ts` | ~30 files w/ hex literals | 4 |
| 5 | `SearchInput` | `src/components/SearchInput.tsx` | 7 (§4) | 5 |
| 6 | `ViewModeSwitcher` | `src/components/ViewModeSwitcher.tsx` | 4 (§4) | 5 |
| 7 | `FilterToolbar` shell | `src/components/FilterToolbar.tsx` | 4 toolbars | 5 |
| 8 | `StatsCard` + `StatsOverviewGrid` | `src/components/StatsCard.tsx` | 4 overviews | 5 |
| 9 | `SegmentedTabs` | `src/components/SegmentedTabs.tsx` | 5 tab bars | 5 |
| 10 | `PageHeader` | `src/components/PageHeader.tsx` | 4-5 headers | 5 |
| 11 | `ConfirmDestructiveDialog` | `src/components/ConfirmDestructiveDialog.tsx` | 2 dialogs (+future) | 5 |
| 12 | `AppModal` foundation | `src/components/AppModal.tsx` | ~28 overlays (incremental) | 5 |
| 13 | `CollectionView` (table/grid switch wrapper) | `src/components/` or `shared/` | members, activities, transfers, drive | 5 |
| 14 | `useFilterState` + client predicates | `src/shared/filtering/` | 4-7 screens (§6) | 6 |
| 15 | `shared/date/{parse,format,ranges,period}` | `src/shared/date/` | ~30 files (§7) | 7 |
| 16 | `shared/formatting/phone.ts` (+age) | `src/shared/formatting/` | 20+ files | 4 |
| 17 | `router.tsx` | `src/router.tsx` | `App.tsx` screen switching | 2 |
| 18 | `getInitials` canonical | `src/shared/formatting/` | `UserAvatar` + dead utils | 4 |

---

## 10. Feature-Specific Differences (must NOT be flattened)

- `ActivityViewMode` includes `'calendar'`; drive uses `'grid' | 'table'` with
  grid default; members/transfers are `'table' | 'grid'`.
- Activities filter defaults `year=2026`; clear keeps `2026` while
  `DatePeriodFilter` "All Time" emits `undefined` — reconcile semantics in
  Phase 6, not by changing behavior.
- `DirectionFilter`/`AccountStateFilter`/`CategoryFilter`/`MemberSubTab` are
  domain predicates — become enums but their matching logic stays in features.
- Members `isJrOnly` toggle, reviews-count badge, and `canWrite`-gated CTAs are
  feature-specific toolbar slots, not shared filter state.
- Access has no view switcher and fixed `limit=10`; transfers paginates
  client-side over `limit:500` — the shared filter hook must allow both
  server-driven and client-driven modes.
- `AccessStatsOverview` intentionally uses a different card layout — shared
  `StatsCard` must support both "footer strip" and "progress bar" variants or
  Access keeps its own composition.
- `VITE_API_URL` fallback conflict (`:3000` vs `:3500`) — Phase 3 must pick the
  real API origin; check which port the dev server actually uses before
  deleting either fallback.
- `window.process.env` shim in `main.tsx` and `__DEV__` global — verify
  dependency usage (pdfjs? sentry?) before removal in Phase 2/3.
- i18n locale files are in `packages/client-core`, not the desktop app —
  Phase 8 additions edit shared package locale JSONs.

---

## 11. Migration Order (dependency-aware)

1. **Phase 2 — Bootstrap/routing**: extract `main.tsx` init blocks
   (zoom restore, Sentry init, process.env shim, prod hardening) into
   `src/bootstrap/`; convert `App.tsx` screen-switching into `src/router.tsx`
   route table. *Depends on nothing; unblocks config service placement.*
2. **Phase 3 — Config + persistence**: create `src/config/desktop.config.ts`,
   migrate 9 env consumers, reconcile `VITE_API_URL` fallback conflict, then
   simplify `tauri-store.adapter.ts` (extract `localStorage`/`memoryFallback`
   helpers; add adapter regression tests first). *Depends on 1 for `isDev* usage.*
3. **Phase 4 — Constants/enums/shared utils**: populate `src/constants/`
   (colors, enums), create `src/shared/{formatting,date,filtering,types}`,
   move `formatCameroonPhone`/`calculateAge`/`getInitials`, consolidate date
   formatting behind locale-aware helpers. *Depends on 3 (config) for `isDev`.*
4. **Phase 5 — Component decomposition + UI primitives**: build
   `SearchInput`, `ViewModeSwitcher`, `FilterToolbar`, `StatsCard`,
   `SegmentedTabs`, `PageHeader`, `ConfirmDestructiveDialog`, `AppModal`;
   migrate the 4 toolbars → 4 overviews → 2 delete dialogs → tab bars →
   headers; then split the 12 oversized files (§1). *Depends on 4 for enums/colors.*
5. **Phase 6 — Filtering**: `useFilterState` + predicates; migrate members →
   activities → transfers → access → notifications → attendance-history →
   intake-reviews one at a time with parity checks. *Depends on 5 (`FilterToolbar`, `SearchInput`).*
6. **Phase 7 — Dates**: finalize `shared/date` API, migrate the ~30
   `toLocaleDateString` call sites feature-by-feature, add boundary/timezone
   tests. *Depends on 4; independent of 5/6 but schedule after to avoid
   merge churn in the same files.*
7. **Phase 8 — i18n**: sweep raw strings (§8), add keys to
   `packages/client-core` locale files (en + fr), incl. interpolation/plurals.
   *Depends on 5 (shared components must accept translated props).*
8. **Phase 9 — Verification**: typecheck/lint/tests, startup & routing smoke,
   config-failure check, store compat, per-screen parity, 600-line audit,
   dead-code removal, docs update.

Each migration step names its files and a parity check (e.g., "toolbar
migration: verify filters produce identical query params via React Query
devtools / network tab").

---

## 12. Phase 1 Checklist Coverage

| Phase 1 task | Map section |
|---|---|
| Files >600 lines | §1 |
| Presentation + TS logic in same file | §1 (split column), §5 |
| Direct env access + required vars | §2 |
| Constants/unions/enums outside constants dir | §3 |
| Duplicated reusable functions | §4 |
| Components used by ≥2 features | §5 |
| Filtering/query comparison | §6 |
| Date parsing/formatting/comparison/ranges | §7 |
| Raw user-facing strings | §8 |
| Refactoring map w/ consumers + migration order | §9–§11 |

**Completion criteria check:** every abstraction in §9 has ≥2 verified
consumers; feature differences documented in §10; migration order respects
dependencies in §11.
