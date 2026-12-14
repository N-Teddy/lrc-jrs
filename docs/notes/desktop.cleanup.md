# Desktop Cleanup and Refactoring Plan

## Goal

Improve the desktop application's maintainability by simplifying entry files, centralizing cross-cutting logic, extracting reusable UI patterns, and removing repeated feature-specific implementations without changing existing behavior.

## Working Rules

- Preserve current behavior while refactoring.
- Keep every source file below 600 lines. Prefer smaller, focused files well before this limit is reached.
- Keep rendering/presentation code separate from business and state-management logic.
- Reuse an existing shared abstraction when it fits; do not create duplicate utilities or components.
- Move desktop-wide constants and enums into clearly categorized files under the desktop constants directory.
- Do not read environment variables directly outside the centralized configuration service.
- Do not provide fallback values for required environment variables.
- Ensure all user-facing text is ready for translation; do not introduce untranslated raw strings.
- Complete and verify one phase before starting large changes in the next phase.

---

## Phase 1: Audit and Refactoring Map

Before extracting code, inventory the current implementations so that shared APIs are based on real use cases.

### Tasks

- [ ] Locate desktop files with more than 600 lines.
- [ ] Identify presentation and TypeScript/business logic that currently live in the same component files.
- [ ] Find all direct environment-variable access and document each required variable.
- [ ] Find constants, union types representing fixed choices, and enums declared outside the constants directory.
- [ ] Find reusable functions duplicated across features.
- [ ] Inventory components or patterns used by at least two features, including:
  - page headers and descriptions
  - toolbars and filter toolbars
  - statistics overviews
  - table and card views
  - multi-view content and view switching
  - tabs and buttons
  - forms
  - modals and dialogs, including delete confirmations
- [ ] Compare filtering and query behavior across all relevant screens.
- [ ] Find all date parsing, formatting, comparison, and range logic.
- [ ] Find raw user-facing strings that bypass the translation system.
- [ ] Produce a refactoring map showing current implementations, the proposed shared abstraction, consumers, and migration order.

### Completion Criteria

- Every planned shared abstraction has at least two confirmed consumers.
- Feature-specific differences are documented before common APIs are designed.
- The migration order accounts for dependencies and avoids duplicate abstractions.

---

## Phase 2: Application Bootstrap and Routing

### 2.1 Simplify `main.tsx`

- [ ] Identify initialization, provider setup, configuration, side effects, and other logic currently in `main.tsx`.
- [ ] Extract each responsibility into a focused module or component.
- [ ] Leave `main.tsx` responsible only for importing and starting the application.

### 2.2 Create Dedicated Routing

- [ ] Move route declarations and router configuration out of `app.tsx`.
- [ ] Create a dedicated `router.tsx` file.
- [ ] Keep `app.tsx` focused on the application shell and top-level composition.
- [ ] Preserve navigation, guards, layouts, redirects, and error states.

### Completion Criteria

- `main.tsx` contains only minimal bootstrap/rendering code.
- All application routes are defined through `router.tsx`.
- Existing startup and navigation behavior remains unchanged.

---

## Phase 3: Configuration and Persistence Cleanup

### 3.1 Centralize Desktop Configuration

- [ ] Create a typed configuration service for all desktop environment-variable access.
- [ ] Define and validate every required environment variable in one place.
- [ ] Fail clearly when a required value is missing or invalid.
- [ ] Remove unapproved fallback values.
- [ ] Replace direct environment-variable access throughout the desktop application with the configuration service.

### 3.2 Simplify `tauri-store.adapter.ts`

- [ ] Identify repeated branches, transformations, and boilerplate.
- [ ] Extract small internal helpers where they improve clarity.
- [ ] Reduce code without changing the adapter's public API, stored data format, error behavior, or runtime behavior.
- [ ] Add or update regression tests before risky simplifications.

### Completion Criteria

- The configuration service is the only environment-variable access point.
- Missing configuration never silently uses a fallback.
- The Tauri store adapter is smaller and easier to follow while remaining behaviorally compatible.

---

## Phase 4: Shared Code, Constants, and Enums

### 4.1 Establish Shared Code Structure

- [ ] Create or refine a desktop `shared` directory.
- [ ] Group reusable code by responsibility rather than placing unrelated helpers in one file.
- [ ] Extract only functions that are genuinely reusable or already duplicated.
- [ ] Keep feature-specific logic inside its owning feature.

Suggested categories, where supported by the audit:

```text
shared/
  date/
  filtering/
  formatting/
  validation/
  types/
```

### 4.2 Organize Constants and Enums

- [ ] Create or expand the desktop constants directory.
- [ ] Move desktop-wide constants into categorized constant files.
- [ ] Move color/theme constants into an appropriate theme or color constants file.
- [ ] Replace fixed-choice string unions with named enums when they represent application domain choices.
- [ ] Place enums in categorized enum files under the constants directory.
- [ ] Replace scattered literals with imports from the canonical definitions.
- [ ] Remove obsolete or duplicate definitions after consumers are migrated.

Example target structure:

```text
constants/
  colors.ts
  routes.ts
  storage.ts
  enums/
    period-mode.ts
    view-mode.ts
```

For example, replace:

```ts
type PeriodMode = 'all' | 'year' | 'month';
```

with a named enum in the relevant enum file and update its consumers.

### Completion Criteria

- Shared utilities have clear ownership, names, and tests where appropriate.
- Desktop-wide constants and domain choice enums have one canonical definition.
- No duplicate constants or fixed-choice definitions remain in migrated files.

---

## Phase 5: Component Decomposition

### 5.1 Separate UI from TypeScript Logic

- [ ] Review components in the global component directory first, followed by feature components.
- [ ] Move stateful/business logic into focused hooks, services, adapters, or utility modules as appropriate.
- [ ] Keep component files focused on composition and rendering.
- [ ] Split files approaching or exceeding 600 lines into cohesive units.
- [ ] Preserve public component APIs unless a planned shared API replaces them.

### 5.2 Build Shared UI Primitives and Patterns

Create shared components only after comparing all known consumers. Each component must support common behavior through a small, typed API and composition points rather than feature-specific conditionals.

- [ ] Shared page header for page name, description, and optional actions.
- [ ] Shared page toolbar and filter toolbar.
- [ ] Shared statistics overview.
- [ ] Shared table-view foundation.
- [ ] Shared card-view foundation.
- [ ] Shared multi-view content/view-switching component.
- [ ] Shared modal/dialog foundation, including confirmation and delete flows.
- [ ] Shared form patterns and controls.
- [ ] Shared tabs and buttons where equivalent primitives do not already exist.
- [ ] Migrate feature implementations incrementally.
- [ ] Delete duplicate implementations only after all consumers are migrated and verified.

### Completion Criteria

- Each extracted shared component serves at least two real feature use cases.
- Feature customization is handled with typed props, slots, or composition.
- Presentation and business logic are separated.
- No source file exceeds 600 lines.
- Repeated UI implementations are removed after migration.

---

## Phase 6: Centralized Filtering and Query Logic

### Tasks

- [ ] Document all current filter types, query parameters, defaults, reset behavior, and serialization rules.
- [ ] Define a normalized filter model that supports the confirmed use cases.
- [ ] Create shared filtering utilities or hooks for:
  - initial filter state
  - filter updates
  - query/search matching
  - reset and clear behavior
  - URL or persistence serialization, where applicable
  - feature-specific predicates or adapters
- [ ] Connect the shared filter toolbar to the centralized filtering model.
- [ ] Migrate screens one at a time and verify result parity.
- [ ] Remove screen-specific filtering implementations that are no longer needed.

### Completion Criteria

- Screens use one filtering foundation with explicit extension points.
- Existing filter results and user interactions remain unchanged.
- Filter state and UI do not implement conflicting defaults or reset behavior.

---

## Phase 7: Centralized Date Handling

### Tasks

- [ ] Catalog every date input format, output format, timezone expectation, comparison, grouping, and range operation.
- [ ] Choose and document one desktop-wide date-handling strategy.
- [ ] Create focused shared date modules rather than one oversized utility file.
- [ ] Centralize parsing, formatting, comparison, date-range, and period operations required by the audited use cases.
- [ ] Make locale and timezone behavior explicit.
- [ ] Migrate consumers incrementally.
- [ ] Add tests for invalid dates, boundaries, timezones, ranges, and locale-sensitive output.

### Completion Criteria

- Date behavior is consistent across desktop features.
- Components do not duplicate date calculations or formatting rules.
- Locale and timezone assumptions are explicit and tested.

---

## Phase 8: Translation Readiness

### Tasks

- [ ] Replace raw user-facing text with translation keys.
- [ ] Include text in shared components, validation messages, empty states, dialogs, buttons, labels, and tooltips.
- [ ] Ensure shared components accept translated content or resolve approved shared keys.
- [ ] Add missing translation entries to the established locale files.
- [ ] Check interpolation, plurals, and dynamic labels.

### Completion Criteria

- Migrated screens contain no untranslated user-facing raw strings.
- Shared components work correctly across supported locales.

---

## Phase 9: Verification and Cleanup

- [ ] Run formatting, linting, type checking, unit tests, and relevant integration/end-to-end tests.
- [ ] Verify desktop application startup and routing.
- [ ] Verify configuration failures are clear and contain no silent fallbacks.
- [ ] Verify Tauri store read/write compatibility.
- [ ] Verify filtering, tables, cards, dialogs, forms, and multi-view behavior on migrated screens.
- [ ] Verify date output in relevant locales and timezones.
- [ ] Verify translated text and layouts.
- [ ] Confirm no source file exceeds 600 lines.
- [ ] Remove dead code, obsolete components, duplicate utilities, and unused exports.
- [ ] Update developer documentation for the new shared APIs and folder structure.

## Recommended Execution Order

1. Audit and create the refactoring map.
2. Simplify bootstrap and routing.
3. Centralize configuration and clean up persistence code.
4. Establish shared code, constants, and enums.
5. Extract component logic and shared UI foundations.
6. Centralize filtering and migrate its consumers.
7. Centralize date handling and migrate its consumers.
8. Complete translation readiness.
9. Run full verification and remove superseded code.

This order establishes low-level dependencies before shared components and feature screens begin using them.
