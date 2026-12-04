# Refactor Verification into a Global Shared Service

## Summary

Refactor the current verification layer so `VerificationService` contains reusable verification primitives and rule assertions, not user- or town-specific lookup APIs.

- Move `verification.service.ts` to `apps/server/src/shared/verification.service.ts`.
- Replace `VerificationModule` with the global `SharedModule` at `apps/server/src/shared/shared.module.ts`.
- Remove all user lookup and town-resolution methods from `VerificationService`.
- Extend `require<T>` with type-safe throwing and nullable overloads.
- Make consuming services query their injected models through `require<T>`.
- Preserve the existing domain-rule assertions, including PC quota, authorization, account, intake, age, and link checks.
- Preserve the current staged and unstaged work rather than overwriting unrelated changes.

## Key Changes

### Generic lookup API

Replace positional arguments with a discriminated options object and use Mongoose’s typed `FilterQuery<T>`.

```ts
type RequireOptions =
  | {
      required: false;
    }
  | {
      required?: true;
      notFoundCode: ErrorCode;
      params?: Record<string, string | number | boolean>;
      errorFactory?: (
        params?: Record<string, string | number | boolean>,
      ) => Error;
    };

async require<T>(
  model: Model<T>,
  filter: FilterQuery<T>,
  options: { required: false },
): Promise<T | null>;

async require<T>(
  model: Model<T>,
  filter: FilterQuery<T>,
  options: Exclude<RequireOptions, { required: false }>,
): Promise<T>;
```

The implementation will:

- Return the document when found.
- Return `null` only when explicitly called with `{ required: false }`.
- Otherwise throw `errorFactory(params)` or `NotFoundAppException`.
- Keep throwing behavior as the default so callers cannot accidentally ignore missing records.
- Convert `requireById<T>` to the same options-object style while retaining malformed-ID validation.

Example nullable lookup:

```ts
const user = await this.verify.require(
  this.userModel,
  { phoneNumber: sanitizedPhone },
  { required: false },
);
```

Example throwing lookup:

```ts
const user = await this.verify.require(
  this.userModel,
  identifier.includes('@')
    ? { email: identifier.trim().toLowerCase() }
    : {
        phoneNumber: PhoneSanitizer.toInternationalDigits(identifier),
      },
  {
    notFoundCode: ErrorCode.AUTH_INVALID_CREDENTIALS,
    errorFactory: () =>
      new UnauthorizedAppException(ErrorCode.AUTH_INVALID_CREDENTIALS),
  },
);
```

### Remove entity-specific lookup methods

Delete these methods from `VerificationService`:

- `userByIdOrNull`
- `findByPhone`
- `findByEmail`
- `resolveIdentifier`
- `requireIdentifier`
- `resolveTown`
- `requireTown`

Update consumers as follows:

- `AuthService` constructs normalized email-or-phone filters and calls `require<T>` in throwing or nullable mode.
- `JwtStrategy` injects `User` model and calls throwing `require<T>` with its existing unauthorized exception.
- Password reset and password-change flows use `require<T>` with their current error codes and exception classes.
- `UsersSeeder` and `ProductionInitService` inject/use the user model and perform nullable `require<T>` lookups.
- No user-specific lookup logic remains in the shared service.

### Town resolution at call sites

Services that already own a `Town` model will normalize the identifier and query it directly through `require<T>`:

```ts
const value = String(townIdentifier).trim();

if (!value || value === 'all' || value === 'national') {
  return null;
}

const town = await this.verify.require(
  this.townModel,
  Types.ObjectId.isValid(value) && value.length === 24
    ? { _id: value }
    : { code: value.toUpperCase() },
  { required: false },
);

const townId = (town?._id as Types.ObjectId | undefined) ?? null;
```

- Valid ObjectId values must match an existing town instead of being accepted solely because their syntax is valid.
- Empty, `all`, and `national` remain valid unscoped inputs and produce `null`.
- Required-town workflows use throwing mode and preserve their current `TOWN_NOT_FOUND` exception type.
- Activities, dashboard, users, and registration-link services will call `require<T>` directly rather than exposing or introducing dedicated town-resolution methods.
- Existing public `resolveTownObjectId` methods and their method-level tests will be removed or replaced with tests of the actual consuming operation.

### Shared module layout

Create the following root-level layout:

```text
apps/server/src/shared/
├── dto/
├── shared.module.ts
└── verification.service.ts
```

`SharedModule` remains global, provides and exports `VerificationService`, and registers only the models still required by retained domain rules. `AppModule` will import `SharedModule`, and all service/test imports will point to the new root path.

## Test Plan

- Add focused `VerificationService` tests covering:

  - Throwing `require<T>` success and missing-document behavior.
  - Nullable `{ required: false }` success and `null` behavior.
  - Custom exception factories and parameters.
  - `requireById<T>` valid, malformed, and missing IDs.
  - Existing retained verification assertions.

- Update auth tests for email normalization, phone sanitization, invalid credentials, anti-enumeration null handling, missing JWT users, and password-reset users.
- Update town-consuming service tests for codes, ObjectIds, nonexistent ObjectIds, unknown codes, and `all`/`national`/empty inputs.
- Update seeder tests to confirm nullable user lookup behavior.
- Update Nest testing modules and manual `VerificationService` construction for the new constructor and import paths.
- Run the server build and Jest suites with non-writing commands, then run the repository type check if server-level validation passes.

## Assumptions

- “Global verification” means generic primitives plus reusable rule assertions; entity-specific lookup helpers are out of scope.
- `VerificationService` keeps its name; only the module becomes `SharedModule`.
- Existing API behavior and exception codes remain unchanged except that syntactically valid but nonexistent town ObjectIds are now rejected or returned as `null`.
- `sanitizePhone`, authorization, uniqueness, PC quota, age, registration-link, account, and intake assertions remain in `VerificationService`.
