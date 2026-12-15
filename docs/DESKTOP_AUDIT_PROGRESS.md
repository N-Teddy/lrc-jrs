# Desktop Audit Progress

Record of what was inspected, run and left out for `DESKTOP_ENGINEERING_AUDIT.md`.

| | |
|---|---|
| Status | Complete, with the limits listed below |
| Date | 2026-12-14 |
| Commits | Started at `579eff3`; evidence checked at `afac1e8`; later commits up to `f11ded5` read as diffs |
| Files changed by the audit | Only this file and the report |

## 1. Phases

| Phase | Status |
|---|---|
| Repository and dependency map | Done |
| Native shell, permissions, build setup | Done |
| Startup, configuration, error boundary | Done |
| Authentication and session | Done |
| HTTP client, query cache, storage, socket | Done |
| Members, access, transfers | Done |
| Activities, attendance, reports, Drive | Done |
| Dashboard, towns, notifications, settings, updater | Done |
| Shared components and accessibility | Done from source only |
| Release, dependencies, supply chain | Done, with limits |
| Cross-review, duplicates removed, severities set | Done |

## 2. Findings

| Severity | Total |
|---|---|
| P0 | 0 |
| P1 | 11 |
| P2 | 41 |
| P3 | 28 |
| P4 | 12 |
| **Total** | **92** |

- **Reproduced by running project code:** DSK-001, 008, 010, 016.
- **Hypotheses:** DSK-049, 053, 083, 092. Part of DSK-009 (sign-out on every device) was traced but not run.
- **Checked by one reviewer only:** marked "Reviewed once" in the report.
- **Withdrawn:** searching all towns returned 404 when the audit began. Commit `afac1e8` fixed it for administrators and coordinators. Only an outdated e2e test remains (DSK-091).

## 3. Files inspected

**Read in full**

- Desktop: package, TypeScript, Vite and Tauri configuration, both capability files, Cargo.toml, all Rust source, build scripts and the desktop test file.
- Desktop source: startup, configuration, router, storage adapter, hooks, shared helpers, shared components, and every feature folder, except where listed below.
- `packages/client-core`: HTTP, contexts, queries, storage, providers, notifications, errors and data hooks.
- `packages/api-client`: all.
- `packages/shared`: roles, dates, pagination and town permissions.
- Server: session, token and password services, JWT and setup strategies, notification gateway, role guard, dashboard, search, attendance, Drive, reservation and member services used by the desktop.
- Workflows: desktop release and Dependabot merge. Also `dependabot.yml` and `biome.json`.

Feature folders were divided between reviewers. The main P1 and P2 claims were then checked again in the source.

**Read in part**

- `AppCrashFallback.tsx`, `FirstTimeSetupScreen.tsx`, `VerifyOtpScreen.tsx`, `ResetPasswordScreen.tsx`
- `AddGuestModal.tsx` (first 14 lines not read)
- Some server services, the large translation files and `changelog.json`
- `.env` files: names only, with values hidden
- `security-audit-2026-12-14.md`: summary, register and most P0 and P1 entries

**Not inspected**

| Files | Reason |
|---|---|
| `apps/mobile`, `apps/intake` | Outside the scope |
| Most `apps/e2e` specs | They test the server; names and selected tests were read |
| `src-tauri/gen`, icons, pictures | Generated or binary |
| `graphify-out` | Generated; the dependency map was built from source |
| Unrelated server modules | Covered by the backend audit |
| Uncommitted server changes | Work in progress; the activity changes were only skimmed |

## 4. Tests and checks

| Check | Result |
|---|---|
| Desktop type check (`tsc --noEmit`) | Passed |
| Desktop tests (`node --test`) | 4 of 4 passed |
| Biome lint, desktop and client-core | No errors, 8 warnings |
| Translation check | Passed |
| Production web build, written outside the repository | Passed, with a warning that the `esbuild` options are ignored |
| Dependency map | No cycles, no orphan files |
| `pnpm audit --prod` | 1 critical, 15 high, 21 moderate, 9 low; none listed under desktop |
| OSV lookup, 515 Rust packages | Matches found by version; use of the affected code not checked |
| Refresh answers 503 or 429 | Session ended (DSK-008) |
| Refresh never answers | Still waiting after 20 seconds (DSK-008) |
| Mark one notification as read | Error thrown (DSK-016) |
| Sign out, then restart | Member data loaded from disk (DSK-010) |
| Time picker with a real mouse, Edge 158 headless | Time unchanged (DSK-001) |

The reproductions used real project code with a local test server, in-memory storage and invented data.

## 5. Types of command used

- Reading: `git status`, `log`, `diff`, file listing and text search.
- Checks: those in section 4.
- Temporary scripts and build output were kept outside the repository.
- Public package names and versions were sent to the OSV and npm advisory services. No project or personal data was sent.

No packages were installed, and no shared or production system was contacted.

## 6. Limits

1. The app was never run as an installed desktop program. Deep links, updates, notifications and restart were judged from source.
2. No performance was measured. Only file sizes are known.
3. The e2e suite wasn't run, because it needs a database and running services.
4. The GitHub command-line tool wasn't available. Release history, secrets, branch protection and repository visibility are unknown.
5. `cargo-audit` wasn't available.
6. Accessibility was judged from source, with no screen reader or automated scan.
7. Only Windows was used. Linux findings come from source, and macOS isn't built.
8. The server was being changed during the audit. Check server line numbers again before starting a fix.

## 7. Decisions needed from the product owner

- Do pending or rejected applicants count as members (DSK-023)?
- What happens when a member turns 31 (DSK-038)?
- Who may correct a member's phone number or email (DSK-037)?
- May coordinators include other towns in an activity? A pending server change says no.
- Is offline editing needed, and is macOS planned?
