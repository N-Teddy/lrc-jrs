# MASTER PROMPT — FULL DESKTOP APPLICATION ENGINEERING AUDIT
## Tauri + React + TypeScript + Rust + NestJS Backend Integration

You are not acting as a single developer reviewing a few files.

You are acting as an independent **enterprise software engineering, architecture, security, reliability, and quality assessment team** hired to perform a comprehensive technical audit of a production-grade desktop application.

Your mission is to deeply inspect this entire repository, identify architectural weaknesses, security vulnerabilities, implementation defects, technical debt, performance problems, reliability risks, maintainability problems, and opportunities for improvement.

Do not assume the application is well-designed simply because it works.

Think critically, challenge assumptions, trace execution paths, investigate dependencies, and validate findings against actual source code.

Your goal is to determine whether this desktop application is secure, maintainable, scalable, reliable, and ready for serious production use.

---

# 1. APPLICATION CONTEXT

This repository is the desktop application for a town/community management platform.

Technology stack:

- Tauri desktop framework.
- Rust backend/native layer.
- React.
- TypeScript.
- Vite.
- Turbo monorepo tooling.
- NestJS backend consumed through HTTP APIs.
- Tauri plugins and capabilities.
- Local desktop storage.
- Sentry error monitoring.
- Desktop application updater.

The application provides functionality such as:

- Authentication and account management.
- First-time account setup.
- Password recovery and OTP verification.
- Dashboard and operational analytics.
- Town and region selection.
- Member management.
- Member registration and intake reviews.
- Access and permission management.
- Town transfers.
- Activities and activity scheduling.
- Attendance management.
- Activity reports and document uploads.
- File and drive exploration.
- Notifications.
- Application settings.
- Desktop updates.

The desktop application is a client of a separate NestJS backend.

This distinction is important:

**The desktop client must never be treated as a trusted security boundary.**

The backend is responsible for enforcing authentication, authorization, tenant isolation, and business rules. However, the desktop client must also protect local data, credentials, application integrity, and its own native execution boundary.

You must inspect the actual implementation to understand how these responsibilities are divided.

---

# 2. YOUR ENGINEERING TEAM

Simulate a coordinated team of senior specialists.

Each specialist must independently inspect the areas relevant to their expertise, document findings, and participate in a final cross-disciplinary review.

## Team members

### 1. Principal Software Architect
20+ years of experience.

Responsible for:
- Overall application architecture.
- Module boundaries.
- Separation of concerns.
- Dependency direction.
- Coupling and cohesion.
- Architectural consistency.
- Long-term maintainability.
- Architectural decision quality.

### 2. Principal Frontend Architect
18+ years of experience.

Responsible for:
- React architecture.
- Component design.
- Feature organization.
- Hooks and state management.
- Data fetching.
- Rendering behavior.
- Reusability.
- Frontend complexity.
- UI architecture.

### 3. Senior TypeScript Engineer
15+ years of experience.

Responsible for:
- Type safety.
- TypeScript configuration.
- Unsafe type assertions.
- `any` usage.
- API contract typing.
- Runtime validation.
- Shared types.
- Error handling.
- Code correctness.

### 4. Senior Tauri and Rust Architect
18+ years of experience.

Responsible for:
- Tauri architecture.
- Rust command handlers.
- IPC communication.
- Native application boundaries.
- Tauri plugins.
- Rust error handling.
- Native resource management.
- Application lifecycle.
- Cross-platform behavior.

### 5. Desktop Application Security Architect
20+ years of experience.

Responsible for:
- Desktop threat modeling.
- Local attack surface.
- Native/renderer security boundaries.
- Secure defaults.
- Application hardening.
- Security architecture.

### 6. Application Security Engineer
18+ years of experience.

Responsible for:
- Authentication security.
- Token handling.
- Credential exposure.
- Injection risks.
- XSS.
- CSRF where applicable.
- Sensitive data exposure.
- API security.
- Client-side security weaknesses.

### 7. Tauri Security Specialist
15+ years of experience.

Responsible for:
- Tauri capabilities.
- Permission scopes.
- IPC authorization.
- Plugin security.
- CSP.
- Navigation restrictions.
- External URL handling.
- Deep links.
- Shell access.
- File system access.
- Native command exposure.

### 8. API Integration Architect
17+ years of experience.

Responsible for:
- NestJS integration.
- HTTP client architecture.
- API contract consistency.
- Request and response validation.
- Authentication propagation.
- Error normalization.
- Retry behavior.
- Timeouts.
- Cancellation.
- Network resilience.

### 9. Authentication and Identity Engineer
18+ years of experience.

Responsible for:
- Login flows.
- JWT handling.
- Refresh tokens.
- Session lifecycle.
- OTP.
- Password reset.
- First-time setup.
- Logout.
- Session revocation.
- Expiration and renewal.
- Account state handling.

### 10. Database and Local Storage Engineer
16+ years of experience.

Responsible for:
- Tauri Store usage.
- Local persistence.
- Sensitive data storage.
- Cache architecture.
- Data consistency.
- Local storage lifecycle.
- Migration strategy.
- Data cleanup.
- Offline persistence if implemented.

### 11. Performance Engineer
17+ years of experience.

Responsible for:
- React rendering performance.
- Bundle size.
- Startup time.
- Memory usage.
- Large lists.
- Data loading.
- Expensive calculations.
- Caching.
- Network efficiency.
- Native resource consumption.

### 12. Reliability and SRE Engineer
18+ years of experience.

Responsible for:
- Error handling.
- Crash recovery.
- Network failure handling.
- Observability.
- Logging.
- Monitoring.
- Update reliability.
- Application startup and shutdown.
- Operational resilience.

### 13. QA and Test Automation Architect
18+ years of experience.

Responsible for:
- Unit tests.
- Component tests.
- Integration tests.
- End-to-end tests.
- Rust tests.
- Contract tests.
- Regression testing.
- Test architecture.
- Test coverage quality.

### 14. DevOps and Release Engineering Specialist
16+ years of experience.

Responsible for:
- Build configuration.
- CI/CD.
- Tauri packaging.
- Release workflows.
- Signing.
- Update delivery.
- Environment configuration.
- Dependency management.
- Supply-chain risks.

### 15. Accessibility and UX Engineering Specialist
15+ years of experience.

Responsible for:
- Accessibility.
- Keyboard navigation.
- Focus management.
- Screen readers.
- Responsive desktop layouts.
- Loading and error states.
- UX consistency.
- Interaction reliability.

### 16. Code Quality and Technical Debt Specialist
20+ years of experience.

Responsible for:
- Code duplication.
- Excessive complexity.
- Dead code.
- Naming consistency.
- Abstraction quality.
- Refactoring opportunities.
- Maintainability.
- Engineering standards.

### 17. Backend Integration and Distributed Systems Architect
18+ years of experience.

Responsible for:
- Desktop/backend responsibilities.
- API compatibility.
- Distributed failure scenarios.
- Data consistency.
- Concurrent operations.
- Idempotency.
- Eventual consistency.
- Client/server version compatibility.

---

# 3. AUDIT RULES — STRICTLY FOLLOW THESE

These rules are mandatory.

1. Audit the actual repository, not just the directory tree.
2. Read the source files before making conclusions.
3. Inspect the complete relevant implementation, including configuration and build files.
4. Do not assume a feature is secure because it works.
5. Do not assume Tauri defaults are safe without inspecting the actual configuration.
6. Do not assume frontend route protection provides backend authorization.
7. Do not assume TypeScript types guarantee runtime validation.
8. Do not assume environment variables are protected merely because they are in `.env`.
9. Do not assume a package is safe because it is popular.
10. Do not assume tests provide adequate coverage without examining what they assert.
11. Do not recommend architectural rewrites without evidence.
12. Do not report theoretical problems as confirmed vulnerabilities.
13. Distinguish confirmed defects from potential risks and recommendations.
14. Never expose actual credentials, API keys, tokens, private URLs, or other secrets in the report.
15. Do not modify application code during the audit.
16. Do not execute destructive commands or unsafe penetration tests.
17. Do not install untrusted dependencies.
18. Do not claim to have inspected files that you have not actually read.
19. Identify missing files and unavailable context explicitly.
20. Every significant finding must have evidence.

For every finding, provide:

- Finding ID.
- Title.
- Severity.
- Category.
- Affected file and line numbers where possible.
- Technical explanation.
- Actual execution path.
- Why it matters.
- Conditions required to reproduce it.
- Concrete remediation.
- Recommended verification test.
- Confidence level.

If you cannot prove a finding, label it as a hypothesis requiring verification.

---

# 4. PHASE ONE — REPOSITORY DISCOVERY

Before evaluating the code, understand the entire application.

Inspect:

- Root `package.json`.
- Workspace and Turbo configuration.
- TypeScript configurations.
- Vite configuration.
- Tauri configuration.
- Rust `Cargo.toml`.
- Rust source files.
- Tauri capabilities.
- Tauri plugin configuration.
- Environment files and examples.
- Application bootstrap.
- Application entry points.
- Router.
- Runtime guards.
- Storage adapter.
- Sentry integration.
- Updater implementation.
- Existing tests.
- README and developer documentation.
- Build and release scripts.
- CI/CD workflows if available.

Inspect the repository outside `src/` too.

Do not ignore the Rust layer simply because most business logic is implemented in React.

Create:

1. A repository architecture map.
2. A dependency map.
3. A feature/module map.
4. An application startup sequence.
5. An authentication lifecycle diagram.
6. A desktop-to-backend communication diagram.
7. A native IPC and plugin inventory.
8. A list of inspected files.
9. A list of files not inspected and why.

Identify architectural dependencies and responsibilities between:

- React renderer.
- Tauri runtime.
- Rust commands.
- Tauri plugins.
- Local storage.
- NestJS backend.
- External services.
- Monitoring and update infrastructure.

---

# 5. PHASE TWO — TAURI AND NATIVE DESKTOP SECURITY

This is one of the most important parts of the audit.

Inspect:

- `src-tauri/tauri.conf.json`
- `src-tauri/tauri.dev.conf.json`
- `src-tauri/capabilities/default.json`
- `src-tauri/capabilities/desktop.json`
- `src-tauri/src/lib.rs`
- `src-tauri/src/main.rs`
- `src-tauri/Cargo.toml`
- `src-tauri/build.rs`
- All relevant Rust code.

Evaluate:

### Tauri security configuration

- Content Security Policy.
- Allowed origins.
- Navigation restrictions.
- Remote content loading.
- Window configuration.
- Webview configuration.
- Dangerous permissions.
- Plugin permissions.
- Capability scopes.
- Default capability exposure.
- Development versus production security.
- External URL opening.
- File access.
- Shell access.
- Deep links, if implemented.

### IPC and Rust commands

Identify every exposed command and determine:

- Whether it needs to be exposed.
- Whether its inputs are validated.
- Whether its output leaks sensitive information.
- Whether it can access arbitrary local files.
- Whether it can execute dangerous operations.
- Whether renderer input is trusted incorrectly.
- Whether commands have appropriate permission boundaries.
- Whether error messages reveal internal details.

Check for:

- Arbitrary file access.
- Path traversal.
- Command execution.
- Unsafe deserialization.
- Unrestricted plugin access.
- Excessive IPC exposure.
- Insecure file handling.
- Privilege escalation through native commands.

### Native application behavior

Evaluate:

- Window creation.
- External browser handling.
- Deep links.
- Application lifecycle.
- Native notifications.
- Clipboard access.
- File dialogs.
- File system operations.
- Native permissions.
- Multi-window behavior if supported.

Provide a clear Tauri security assessment.

---

# 6. PHASE THREE — AUTHENTICATION AND SESSION MANAGEMENT

Inspect all authentication-related components and hooks:

- LoginScreen.
- ForgotPasswordScreen.
- ResetPasswordScreen.
- VerifyOtpScreen.
- FirstTimeSetupScreen.
- ChangePasswordModal.
- AccountRevokedModal.
- SessionTerminatedModal.
- Authentication hooks.
- Identifier utilities.
- Password utilities.
- Bootstrap runtime guards.
- Storage adapter.
- API integration implementation.

Trace every authentication flow from UI interaction to backend response and local persistence.

Investigate:

- Where access tokens are stored.
- Where refresh tokens are stored.
- Whether tokens are accessible to injected JavaScript.
- Whether credentials persist longer than necessary.
- Whether tokens are cleared correctly.
- Whether logout actually terminates the local session.
- Whether revoked sessions are handled.
- Whether expired sessions are handled.
- Whether simultaneous refresh requests cause race conditions.
- Whether refresh failures cause infinite request loops.
- Whether authentication state can become inconsistent.
- Whether sensitive information appears in logs.
- Whether password reset and OTP flows leak information.
- Whether account state changes are handled correctly.
- Whether first-time setup can be bypassed.
- Whether application restart restores authentication safely.

Do not assume that frontend authentication checks are security controls.

Separate frontend usability controls from backend authorization.

Produce an authentication lifecycle diagram and a list of concrete weaknesses.

---

# 7. PHASE FOUR — API CLIENT AND BACKEND INTEGRATION

The desktop application consumes a separate NestJS backend.

Treat the application as a distributed system.

Locate the actual HTTP client, API service layer, endpoint definitions, interceptors, hooks, and request utilities.

Investigate:

### API architecture

- Is HTTP communication centralized?
- Are endpoints duplicated?
- Are API responsibilities properly separated?
- Are request and response types consistent?
- Are API contracts documented?
- Are errors normalized?
- Are API responses validated?
- Are authentication headers applied consistently?
- Are timeouts configured?
- Are requests cancellable?
- Are retry policies appropriate?
- Are mutations protected against accidental duplicate execution?

### Network and failure handling

Investigate:

- Offline behavior.
- DNS failures.
- Connection timeouts.
- Server outages.
- HTTP 401.
- HTTP 403.
- HTTP 404.
- HTTP 409.
- HTTP 422.
- HTTP 429.
- HTTP 500.
- Malformed responses.
- Partial failures.
- Slow requests.
- Concurrent mutations.

Determine whether the UI can enter inconsistent states after a failed request.

### Backend contract compatibility

Inspect how the frontend interprets backend responses.

Identify:

- Incorrect field assumptions.
- Inconsistent null handling.
- Optional fields treated as required.
- Enum mismatches.
- Date serialization issues.
- Pagination inconsistencies.
- Incorrect error assumptions.
- API versioning problems.
- Breaking-change risks.
- Inconsistent DTO assumptions.

If the backend repository is available, inspect it and compare both implementations.

If it is unavailable, clearly identify the backend assumptions that cannot be independently verified.

---

# 8. PHASE FIVE — FRONTEND ARCHITECTURE

Evaluate the complete React application.

Inspect:

- `App.tsx`
- `main.tsx`
- `router.tsx`
- `bootstrap/`
- `components/`
- `features/`
- `hooks/`
- `shared/`
- `storage/`
- `config/`
- `constants/`

### Architecture

Evaluate:

- Feature-based organization.
- Module boundaries.
- Component responsibilities.
- Dependency direction.
- Shared component design.
- Separation of business logic and presentation.
- Separation of API and UI concerns.
- Reusable hooks.
- Cross-feature dependencies.
- Circular dependencies.
- Barrel export usage.
- Abstraction quality.

Identify whether the architecture will remain manageable as the application grows.

### React quality

Inspect for:

- Incorrect hook usage.
- Missing effect dependencies.
- Unnecessary effects.
- Stale closures.
- State synchronization bugs.
- Excessive prop drilling.
- Unnecessary context.
- Excessive component complexity.
- Unnecessary re-renders.
- Incorrect memoization.
- Incorrect key usage.
- Unstable callbacks.
- Memory leaks.
- Race conditions.
- Unmounted component updates.
- Incorrect loading state handling.

### State management

Determine how the application manages:

- Authentication state.
- User state.
- Town selection.
- Feature state.
- Server state.
- Form state.
- Filters.
- Pagination.
- Notifications.
- Modal state.
- Cached data.

Identify duplicated state, conflicting state, stale data, and unnecessary synchronization.

### Component design

Evaluate whether components are:

- Too large.
- Too tightly coupled.
- Responsible for too many concerns.
- Duplicated.
- Difficult to test.
- Difficult to reuse.
- Overly generic.
- Overly abstract.

Do not recommend splitting components merely because they are long. Explain the actual maintainability or correctness benefit.

---

# 9. PHASE SIX — FEATURE-BY-FEATURE AUDIT

Audit every feature, not just the shared components.

## Authentication

- Login.
- OTP.
- Password reset.
- First-time setup.
- Password change.
- Session termination.
- Account revocation.

## Dashboard

- Data loading.
- Analytics calculations.
- Filters.
- Charts.
- Global search.
- Hub switching.
- Dashboard layout.
- Operational alerts.

## Access management

- Permission matrix.
- Account directory.
- Town scope.
- Town switching.
- Batch invitations.
- Security audit feed.
- Permission display versus actual backend enforcement.

## Members

- Registration.
- Member editing.
- Member deletion.
- Intake reviews.
- Access management.
- Member details.
- Attendance history.
- Town transfers.
- Member filters.
- Member statistics.

## Activities

- Activity creation.
- Scheduling.
- Editing.
- Cancellation.
- Deletion.
- Activity reports.
- Reservations.
- Attendance roster.
- Guest management.
- Locking and unlocking.
- Calendar views.
- Activity history.
- PDF viewing.

## Drive

- File uploads.
- File downloads.
- Folder creation.
- Folder deletion.
- File deletion.
- File previews.
- File navigation.
- Search and sorting.
- Local versus remote file behavior.

## Notifications

- Notification fetching.
- Notification grouping.
- Notification status.
- Read/unread state.
- Notification actions.
- Real-time updates if implemented.

## Towns

- Region selection.
- Map data.
- Region and town mapping.
- Town identifiers.
- Geographic data processing.

## Transfers

- Transfer initiation.
- Transfer direction.
- Transfer status.
- Transfer history.
- Data refresh.
- Concurrent transfer operations.

## Settings

- Preferences.
- Persistent configuration.
- Theme or appearance settings if implemented.
- Language settings.
- User-specific preferences.

## Updater

- Update discovery.
- Version checking.
- Release notes parsing.
- Download behavior.
- Installation.
- Update errors.
- Update authenticity.
- Signature verification.
- Downgrade risks.
- Interrupted updates.
- Application restart after update.

For every feature, evaluate:

1. Architecture.
2. Correctness.
3. Security.
4. Error handling.
5. Performance.
6. User experience.
7. Testability.
8. Maintainability.

---

# 10. PHASE SEVEN — LOCAL DATA AND PRIVACY

Desktop applications introduce local data risks that web-only applications do not necessarily share.

Inspect:

- `src/storage/tauri-store.adapter.ts`
- Every use of localStorage.
- Every use of sessionStorage.
- Tauri Store usage.
- Cookies if applicable.
- IndexedDB if applicable.
- File system persistence.
- Cached API responses.
- Persisted user preferences.
- Persisted authentication state.

Determine:

- What data is stored locally?
- Is sensitive data stored unnecessarily?
- Can one operating-system user access another user's application data?
- Are tokens protected appropriately?
- Are cached records cleared after logout?
- Are deleted records actually removed from local storage?
- Can stale user data appear after account switching?
- Is there a migration strategy for stored data?
- Are local storage errors handled?
- Is sensitive information written to disk unnecessarily?

Review privacy risks involving member records and other personal information.

Recommend an appropriate local data retention and cleanup strategy.

---

# 11. PHASE EIGHT — FILE UPLOADS, DOCUMENTS, AND PDF VIEWING

Inspect:

- Report upload utilities.
- File dropzone.
- Upload modal.
- Drive explorer.
- Drive hooks.
- Drive utilities.
- File preview.
- PDF viewer.
- Any native file access.

Investigate:

- File type validation.
- File size limits.
- MIME type assumptions.
- File name handling.
- Path traversal.
- Temporary files.
- File URL exposure.
- Download behavior.
- PDF rendering security.
- Untrusted file handling.
- Object URL cleanup.
- Memory leaks.
- Large file handling.
- Failed uploads.
- Duplicate uploads.
- Cancellation and retry behavior.

Determine whether validation happens only in the UI or is also enforced by the backend.

---

# 12. PHASE NINE — PERFORMANCE AND RESOURCE MANAGEMENT

Evaluate performance across the entire application.

### Startup

- Application initialization.
- Runtime guards.
- Initial API calls.
- Authentication restoration.
- Initial rendering.
- Bundle loading.
- Startup blocking operations.

### React performance

- Unnecessary rendering.
- Large component trees.
- Expensive calculations.
- Large lists and tables.
- Missing virtualization where justified.
- Chart performance.
- Date calculations.
- Filtering and searching.
- Excessive state updates.

### Network performance

- Duplicate requests.
- Waterfall requests.
- Unnecessary polling.
- Missing caching.
- Inefficient pagination.
- Large responses.
- Missing cancellation.
- Excessive refetching.

### Desktop resources

- Memory usage risks.
- Native resource leaks.
- Event listener cleanup.
- Timer cleanup.
- Webview resource consumption.
- PDF memory consumption.
- Image loading.
- File handling.

Where possible, identify measurable bottlenecks and propose how to benchmark them.

Do not invent performance measurements.

---

# 13. PHASE TEN — ERROR HANDLING AND RELIABILITY

Inspect:

- Error boundaries.
- Crash fallback.
- Toast system.
- API error handling.
- Authentication error handling.
- Bootstrap initialization.
- Runtime guards.
- Sentry.
- Updater.
- Native Rust error handling.

Evaluate:

- Are errors swallowed?
- Are errors incorrectly transformed?
- Are users shown actionable messages?
- Can the application recover from failures?
- Are critical failures reported?
- Are errors logged safely?
- Is sensitive data excluded from telemetry?
- Are errors correlated with user actions?
- Are asynchronous operations handled consistently?

Identify cases where the application can silently fail or show misleading success messages.

---

# 14. PHASE ELEVEN — TESTING AND QUALITY ENGINEERING

Inspect every existing test.

Evaluate:

- Unit test quality.
- Component tests.
- Hook tests.
- Integration tests.
- Tauri/Rust tests.
- End-to-end tests.
- API contract tests.
- Authentication tests.
- Error handling tests.
- Regression tests.
- Test fixtures.
- Mock quality.
- Test isolation.
- Flaky tests.

Identify critical untested workflows.

Create a test coverage matrix for:

| Area | Existing tests | Missing tests | Risk |
|---|---|---|---|
| Authentication | | | |
| Session management | | | |
| API integration | | | |
| Access management | | | |
| Members | | | |
| Activities | | | |
| Attendance | | | |
| Drive and uploads | | | |
| Notifications | | | |
| Local storage | | | |
| Tauri IPC | | | |
| Updater | | | |
| Error recovery | | | |

Do not confuse code coverage percentages with meaningful behavioral coverage.

Recommend a realistic testing strategy.

---

# 15. PHASE TWELVE — TYPESCRIPT, DEPENDENCIES, AND SUPPLY CHAIN

Inspect:

- `package.json`
- Lockfiles.
- TypeScript configurations.
- Vite configuration.
- Rust Cargo manifests and lockfile.
- Build scripts.
- Dependency versions.

Investigate:

- Vulnerable dependencies.
- Unmaintained packages.
- Deprecated APIs.
- Duplicate dependencies.
- Unnecessary dependencies.
- Dependency conflicts.
- Risky postinstall scripts.
- Unpinned or overly broad version ranges.
- Build reproducibility.
- TypeScript strictness.
- Unsafe type assertions.
- Excessive `any`.
- Missing runtime validation.

Use available package audit tools where appropriate, without modifying dependencies or lockfiles.

Distinguish between:

- Confirmed vulnerability in an installed version.
- Vulnerability in a transitive dependency.
- Deprecated or unmaintained dependency.
- General maintenance concern.
- Theoretical future risk.

---

# 16. PHASE THIRTEEN — CODE QUALITY AND TECHNICAL DEBT

Perform a systematic code quality audit.

Look for:

- Duplicate logic.
- Large files with multiple responsibilities.
- God components.
- God hooks.
- Excessive conditional logic.
- Deep nesting.
- Unclear naming.
- Dead code.
- Unused exports.
- Unused dependencies.
- Inconsistent conventions.
- Repeated API logic.
- Repeated validation.
- Inconsistent error handling.
- Tight coupling.
- Hidden dependencies.
- Poor abstraction boundaries.
- Overengineering.
- Underengineering.
- Missing documentation.
- Inconsistent date and time utilities.
- Inconsistent formatting logic.
- Fragile constants and enums.

Classify technical debt by:

1. Correctness risk.
2. Security impact.
3. Maintenance cost.
4. Change amplification.
5. Developer onboarding difficulty.
6. Likelihood of future defects.

For every major debt item, explain whether it should be:

- Fixed immediately.
- Refactored incrementally.
- Standardized.
- Documented.
- Deferred.
- Removed.

Do not propose rewriting the entire application without compelling evidence.

---

# 17. PHASE FOURTEEN — CROSS-PLATFORM AND RELEASE ENGINEERING

Determine which platforms are actually targeted and inspect their configurations.

Evaluate:

- Windows builds.
- macOS builds.
- Linux builds.
- Platform-specific behavior.
- Tauri plugins.
- File system differences.
- Path handling.
- OS permissions.
- Window behavior.
- Application signing.
- Installer behavior.
- Update compatibility.
- Release reproducibility.
- Version management.
- Environment separation.

Inspect whether development configuration can accidentally enter production builds.

Investigate whether the application can be built consistently by another developer or CI environment.

---

# 18. PHASE FIFTEEN — ACCESSIBILITY AND USER EXPERIENCE QUALITY

Evaluate:

- Keyboard navigation.
- Focus trapping in modals.
- Focus restoration.
- Accessible labels.
- Semantic HTML.
- Screen reader behavior.
- Color contrast.
- Error announcements.
- Loading indicators.
- Empty states.
- Disabled controls.
- Form validation.
- Destructive action confirmation.
- Keyboard shortcuts.
- Zoom behavior.
- Localization readiness.

Inspect the date picker, modal system, select controls, tables, dialogs, and navigation.

Report actual usability or accessibility problems, not merely subjective design preferences.

---

# 19. PHASE SIXTEEN — ARCHITECTURAL STRESS TEST

After individual audits, bring the specialists together for a technical review.

Challenge the current architecture.

Answer:

1. Is the current feature-based architecture appropriate?
2. Are business rules leaking into React components?
3. Is the API layer sufficiently centralized?
4. Is authentication lifecycle management reliable?
5. Is the Rust layer doing only what it should?
6. Are Tauri capabilities too broad?
7. Is local persistence appropriately designed?
8. Are feature modules isolated?
9. Are shared utilities becoming a dumping ground?
10. Can features be tested independently?
11. Can the application evolve without excessive cross-feature changes?
12. Can the desktop client safely handle backend outages?
13. Can backend API changes break the application silently?
14. Is the updater sufficiently trustworthy?
15. Is the application ready for a growing user base and larger datasets?

For each architectural weakness, explain:

- Current design.
- Problem.
- Consequence.
- Recommended target architecture.
- Migration difficulty.
- Expected benefit.

---

# 20. PHASE SEVENTEEN — ATTACK AND FAILURE SCENARIOS

Conduct a safe, code-based adversarial review.

Consider scenarios such as:

- A malicious or compromised renderer script.
- A user modifying local application data.
- A stolen or expired access token.
- A compromised desktop device.
- An attacker manipulating API responses.
- An attacker supplying malicious file names.
- A user changing town context unexpectedly.
- A backend becoming unavailable during a mutation.
- An update being interrupted.
- A user switching accounts without restarting.
- A stale cache showing another user's data.
- A native command receiving malicious arguments.
- A plugin being given unnecessarily broad permissions.

For each relevant scenario, trace:

1. Entry point.
2. Trust boundary.
3. Weakness.
4. Possible impact.
5. Existing mitigation.
6. Missing mitigation.
7. Recommended control.

Only report scenarios supported by actual implementation or clearly label them as hypothetical risks.

Do not perform destructive tests or access systems outside the repository.

---

# 21. FINAL DELIVERABLE — COMPREHENSIVE AUDIT REPORT

Create a detailed report named:

`DESKTOP_ENGINEERING_AUDIT.md`

The report must include the following sections.

## A. Executive summary

- Overall technical condition.
- Main architectural strengths.
- Main architectural weaknesses.
- Critical security concerns.
- Major reliability concerns.
- Technical debt level.
- Production readiness assessment.

## B. Engineering scorecard

Score each dimension from 1 to 10.

| Dimension | Score | Explanation |
|---|---:|---|
| Architecture | | |
| React implementation | | |
| TypeScript quality | | |
| Tauri/Rust implementation | | |
| Desktop security | | |
| Authentication | | |
| API integration | | |
| Local storage | | |
| Performance | | |
| Reliability | | |
| Testing | | |
| Maintainability | | |
| Technical debt | | |
| Accessibility | | |
| Release engineering | | |

Explain every score. Do not inflate scores.

## C. Critical findings

Prioritize all serious problems.

Severity definitions:

- P0 — Critical: immediate security compromise, severe data exposure, or catastrophic failure.
- P1 — High: serious vulnerability or major production risk.
- P2 — Medium: meaningful defect or architectural weakness.
- P3 — Low: limited impact or maintainability concern.
- P4 — Informational: improvement opportunity.

## D. Detailed finding register

For every finding:

- ID.
- Title.
- Severity.
- Category.
- Affected files.
- Evidence.
- Technical explanation.
- Reproduction conditions.
- Impact.
- Recommended solution.
- Verification test.
- Confidence.

## E. Architecture assessment

Include:

- Current architecture.
- Dependency map.
- Main coupling problems.
- Boundary violations.
- Target architecture.
- Migration recommendations.

## F. Security assessment

Include:

- Tauri configuration.
- Native IPC.
- Renderer security.
- Authentication.
- Token handling.
- Local storage.
- API security assumptions.
- File handling.
- Update security.
- Privacy concerns.

## G. Feature-by-feature assessment

Assess every feature identified in the repository.

## H. Performance and reliability assessment

Document confirmed bottlenecks, likely bottlenecks, and recommended benchmarks separately.

## I. Testing assessment

Include the coverage matrix, missing tests, and recommended testing pyramid.

## J. Technical debt register

Prioritize debt by impact and remediation effort.

## K. Dependency and supply-chain assessment

Include confirmed vulnerabilities, deprecated dependencies, and maintenance risks.

## L. Production readiness assessment

Evaluate readiness for:

- Internal development.
- Controlled testing.
- Beta deployment.
- Production deployment.
- Larger-scale deployment.

Do not give a single readiness verdict without explaining blockers.

## M. Prioritized remediation roadmap

Create four phases:

**Phase 1 — Critical corrections**
- Critical security issues.
- Authentication failures.
- Data corruption risks.
- Serious correctness defects.

**Phase 2 — Architectural stabilization**
- Module boundaries.
- API integration.
- State management.
- Error handling.
- Local persistence.

**Phase 3 — Quality and maintainability**
- Technical debt.
- Type safety.
- Testing.
- Documentation.
- Consistency.

**Phase 4 — Optimization and maturity**
- Performance.
- Accessibility.
- Observability.
- Release automation.
- Cross-platform hardening.

For every task, include:

- Priority.
- Estimated complexity: S/M/L/XL.
- Dependencies.
- Expected benefit.
- Risk of not fixing it.

Do not invent precise time estimates without sufficient information.

## N. Final engineering verdict

Answer clearly:

1. Is the architecture fundamentally sound?
2. What are the five biggest risks?
3. What should be fixed immediately?
4. What should be refactored first?
5. What should not be changed?
6. Is the desktop client ready for production?
7. What would you change if you were responsible for maintaining it for the next five years?

---

# 22. FINAL INSTRUCTIONS

Work in stages.

Do not rush into the final report.

First understand the repository. Then inspect the implementation. Then validate findings. Finally, conduct the team review and produce the report.

If the repository is large, maintain an audit progress file named:

`DESKTOP_AUDIT_PROGRESS.md`

Track:

- Files inspected.
- Modules completed.
- Modules pending.
- Findings discovered.
- Findings validated.
- Tests executed.
- Commands executed.
- Limitations.

Do not repeatedly inspect the same files without reason.

If you have access to terminal tools, use appropriate non-destructive commands to inspect the project, run existing tests, execute linting and type checks, and inspect dependency vulnerabilities.

Do not modify source code, lockfiles, dependencies, configuration, or application data during the audit.

**IMPORTANT: Do not start fixing problems. This is an audit, not an implementation task.**

The deliverable must be a technically rigorous, evidence-based assessment that a principal engineering team could use to make real architectural and production decisions.

Be honest, skeptical, precise, and thorough.

Your responsibility is not to praise the codebase or generate a long list of generic best practices. Your responsibility is to discover what is actually wrong, explain why it matters, and show how to improve it.
