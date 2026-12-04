# Authorization and Token Refactor Plan

## 1. Unify role and town authorization

Expand `RolesGuard` into the single authorization-policy guard and retire the duplicated authorization logic in `TownScopeGuard` and `VerificationService.authorize()`.

Preserve the current policy:

| Role | Home-town read | Home-town write | Other-town read | Other-town write |
| --- | --- | --- | --- | --- |
| AP | Yes | Yes | Yes | Yes |
| PC | Yes | Yes | Yes | No |
| MEMBER | Yes | No | Only when allow-listed | No |

### Authorization metadata

Replace separate `@Roles()` and `@TownScope()` behavior with a declarative decorator that supports:

- Permitted roles.
- Read or write access.
- A town ID from params, query, body, or header.
- A resource resolver for routes that only contain a member, activity, registration-link, or report ID.

```ts
export interface AccessPolicy {
  roles?: UserRole[];
  action?: 'read' | 'write';
  town?: {
    source: 'param' | 'query' | 'body' | 'header';
    key: string;
  };
  resource?: {
    type: 'member' | 'activity' | 'registration-link';
    param: string;
  };
}

export const ACCESS_POLICY_KEY = 'access-policy';

export const Authorize = (policy: AccessPolicy) =>
  SetMetadata(ACCESS_POLICY_KEY, policy);
```

Example routes:

```ts
@Get()
@Authorize({
  action: 'read',
  town: { source: 'query', key: 'townId' },
})
findAll() {}

@Patch(':id')
@Authorize({
  roles: [UserRole.AP, UserRole.PC],
  action: 'write',
  resource: { type: 'member', param: 'id' },
})
updateMember() {}

@Post()
@Authorize({
  roles: [UserRole.AP, UserRole.PC],
  action: 'write',
  town: { source: 'body', key: 'homeTownId' },
})
createMember() {}
```

Keep `@Roles()` temporarily as a compatibility wrapper or support its existing metadata until all controllers have migrated.

## 2. Resource-aware guard resolution

Create an injectable resolver registry used by `RolesGuard` when the target town is not directly present in the request.

Resolvers will perform minimal projections and return only the canonical town ID:

```ts
export interface ResourceTownResolver {
  resolveTownId(resourceId: string): Promise<string>;
}

@Injectable()
export class MemberTownResolver implements ResourceTownResolver {
  constructor(
    @InjectModel(User.name)
    private readonly users: Model<UserDocument>,
  ) {}

  async resolveTownId(memberId: string): Promise<string> {
    const member = await this.users
      .findById(memberId)
      .select('homeTownId')
      .lean()
      .exec();

    if (!member) {
      throw new NotFoundAppException(ErrorCode.MEMBER_NOT_FOUND);
    }

    return member.homeTownId.toString();
  }
}
```

Provide equivalent resolvers for activities and registration links. Activity resolution must account for the operation's ownership rule—normally `hostTownId`, falling back to `townId` where legacy records require it.

The improved `RolesGuard` will:

1. Read route policy metadata.
2. Require an authenticated user.
3. Reject revoked accounts.
4. Verify the role list.
5. Resolve the requested town directly or through a resource resolver.
6. Canonicalize town codes and IDs to the town's Mongo ID.
7. Apply the AP/PC/MEMBER access matrix.
8. Attach the authorized scope to the request.
9. Throw the appropriate exception itself instead of returning `false`.

```ts
export interface AuthorizedRequest extends Request {
  user: IAuthUser;
  accessScope?: {
    townId?: string;
    action: 'read' | 'write';
  };
}
```

Services may consume the normalized town ID for filtering, but must no longer repeat role or cross-town authorization.

## 3. Controller and service migration

Audit every protected controller and annotate all town-sensitive routes, including:

- Member listing, statistics, details, updates, access changes, transfers, and creation.
- Activity listing, statistics, creation, updates, attendance, reports, and deletion.
- Dashboard data.
- Registration-link creation, listing, deactivation, pending reviews, and review decisions.
- Any new route that returns or modifies town-owned data.

For list routes, pass the guard-approved canonical town scope into the service:

```ts
async findAll(
  @Query() query: MemberQueryDto,
  @AuthorizedScope() scope: AuthorizedTownScope,
) {
  return this.usersService.findAll(query, scope.townId);
}
```

Remove service authorization calls such as:

```ts
this.verify.authorize(currentUser, {
  roles: [UserRole.AP, UserRole.PC],
  townId,
  write: true,
});
```

Keep domain validations in services, including:

- Resource existence.
- Intake status transitions.
- PC quotas.
- Age eligibility.
- Uniqueness.
- Registration-link usability.
- Account state rules that are part of authentication.

Remove `TownScopeGuard` after all route metadata and resolver tests are complete.

## 4. Extract application token and JWT logic

Create a server-side shared component at:

```text
apps/server/src/shared/token/token.service.ts
```

It should remain server-side because it depends on NestJS, `JwtService`, Mongoose token models, authentication exceptions, and runtime configuration. Export it through a small `TokenModule`.

Do not move this logic into `packages/shared`, which should remain framework-independent.

Google Drive service-account JWT/OAuth caching stays in `DriveService`; it is a separate external protocol and should not be coupled to user authentication.

### TokenService responsibilities

The service will own:

- Cryptographically secure opaque-token generation.
- SHA-256 opaque-token hashing.
- bcrypt secret hashing.
- Comparison with automatic exception throwing.
- Access JWT generation.
- Setup JWT generation.
- JWT decoding and verification helpers.
- Refresh-token creation, lookup, validation, rotation, reuse detection, and revocation.
- Password-reset OTP hashing and assertion.
- Password-reset token generation and validation.
- Expiration calculations using `DateUtil`.
- Token-related error selection.

Comparison methods must assert success internally:

```ts
async assertSecretMatches(
  plainValue: string,
  storedHash: string | undefined,
  errorCode: ErrorCode = ErrorCode.AUTH_INVALID_CREDENTIALS,
): Promise<void> {
  if (!storedHash || !(await bcrypt.compare(plainValue, storedHash))) {
    throw new UnauthorizedAppException(errorCode);
  }
}
```

Callers will therefore use:

```ts
await this.tokenService.assertSecretMatches(
  loginDto.password,
  user.passwordHash,
);
```

They will not repeat:

```ts
const matches = await bcrypt.compare(input, hash);
if (!matches) {
  throw new UnauthorizedAppException(...);
}
```

### JWT methods

```ts
signAccessToken(user: UserDocument): string;

signSetupToken(userId: string): string;

verifyAccessToken(token: string): JwtPayload;

decodeToken(token: string): JwtPayload | null;
```

Centralize `JwtPayload` in the token component:

```ts
export interface JwtPayload {
  sub: string;
  role?: UserRole;
  homeTownId?: string;
  purpose: 'access' | 'setup';
  iat?: number;
  exp?: number;
}
```

Adding a `purpose` claim prevents a setup JWT from being accepted as a normal access JWT. `JwtStrategy` must require `purpose === 'access'`; the setup flow must require `purpose === 'setup'`.

### Refresh-token API

```ts
createRefreshToken(userId: Types.ObjectId): Promise<string>;

rotateRefreshToken(rawToken: string): Promise<{
  userId: Types.ObjectId;
  refreshToken: string;
}>;

revokeToken(rawToken: string): Promise<void>;

revokeAllForUser(userId: string | Types.ObjectId): Promise<void>;
```

Refresh-token rotation remains atomic in intent:

- Hash and locate the supplied token.
- Reject missing, revoked, or expired tokens.
- On reuse, revoke every refresh token belonging to that user.
- Generate the replacement.
- Mark the old record revoked and record `replacedByTokenHash`.
- Persist the replacement.
- Return the raw replacement only once.

Where supported, use a MongoDB transaction; otherwise preserve the current ordered writes and add tests for partial failure behavior.

## 5. Simplify AuthService

After extraction, `AuthService` becomes an authentication workflow coordinator:

```ts
async login(dto: LoginDto) {
  const user = await this.findLoginUser(dto.identifier);
  this.verify.assertAccountActive(user, { requireAppAccess: true });

  if (user.isTemporaryPassword && user.tempPasswordHash) {
    const matches = await this.tokenService.matchesSecret(
      dto.password,
      user.tempPasswordHash,
    );

    if (matches) {
      this.tokenService.assertNotExpired(
        user.tempPasswordExpiresAt,
        ErrorCode.AUTH_TEMP_PASSWORD_EXPIRED,
      );

      return this.setupRequiredResult(
        user,
        this.tokenService.signSetupToken(user.id),
      );
    }
  }

  await this.tokenService.assertSecretMatches(
    dto.password,
    user.passwordHash,
  );

  return this.issueSession(user);
}
```

The temporary-password branch needs a non-throwing `matchesSecret()` because failure must fall through to permanent-password comparison. Everywhere that requires a definitive match must use the throwing assertion method.

`AuthService` should no longer directly import `crypto`, `bcrypt`, or `JwtService`.

Password hashing for permanent passwords should also go through the shared token/credential component so salt rounds are centralized.

## 6. Make logout authenticated

Remove `@Public()` from logout. Since `JwtAuthGuard` is already global, the endpoint will require a valid access JWT.

Use the authenticated user instead of decoding the authorization header again:

```ts
@Post('logout')
@ApiBearerAuth()
@HttpCode(HttpStatus.OK)
@ApiOperation({ summary: 'Logout from all active sessions' })
async logout(
  @CurrentUser('id') userId: string,
  @Body() dto?: RefreshTokenDto,
) {
  return this.authService.logout(userId, dto?.refreshToken);
}
```

Service behavior:

```ts
async logout(userId: string, refreshToken?: string) {
  if (refreshToken) {
    await this.tokenService.revokeToken(refreshToken);
  }

  await Promise.all([
    this.tokenService.revokeAllForUser(userId),
    this.usersService.update(userId, {
      lastLogoutAt: DateUtil.now(),
    }),
  ]);

  return operationResult(undefined, SuccessCode.AUTH_LOGOUT_SUCCESS);
}
```

This preserves the existing all-session logout behavior while eliminating insecure identity recovery through an unverified decoded token.

Update API documentation so logout advertises:

- Required bearer authentication.
- Optional refresh-token body.
- `401` for missing, invalid, expired, or previously invalidated access JWTs.

## 7. JWT strategy changes

Keep Passport extraction and signature verification in `JwtStrategy`, but delegate reusable token assertions to `TokenService`.

The strategy will:

- Accept only access-purpose JWTs.
- Load the current user.
- Reject revoked accounts.
- Reject tokens issued before `lastLogoutAt`.
- Return the authenticated user.

The setup-token endpoint must use a dedicated setup-token guard or strategy so an access token cannot substitute for a setup token and vice versa.

## 8. Testing and acceptance criteria

### RolesGuard tests

Cover:

- AP read/write in home and other towns.
- PC read/write in home town.
- PC read in another town.
- PC write rejection in another town.
- MEMBER home/allow-listed reads.
- MEMBER non-allow-listed and all write rejections.
- Revoked account rejection.
- Missing user rejection.
- Town code and ObjectId canonicalization.
- Header/query/body/parameter town extraction.
- Member/activity/registration-link resource resolution.
- Missing resource behavior.
- Controller method is not invoked after guard rejection.

### TokenService tests

Cover:

- Secure token generation and hashing.
- Successful comparison.
- Incorrect, absent, and malformed hash assertions.
- Access/setup JWT purpose separation.
- Refresh creation and expiration.
- Rotation and replacement linkage.
- Revoked-token reuse detection and all-session revocation.
- Reset OTP comparison and attempt limits.
- Reset-token generation, expiration, one-time use, and invalidation.
- Exceptions use the expected application error codes.

### Authentication tests

Cover:

- Normal login.
- Temporary-password setup flow.
- Permanent-password fallback after a temporary-password mismatch.
- Refresh rotation.
- Authenticated logout.
- Logout without bearer token returns `401`.
- Logout updates `lastLogoutAt` and revokes every refresh token.
- Access JWT issued before logout is rejected afterward.
- Setup JWT cannot access ordinary authenticated endpoints.

### Completion criteria

- No controller or service manually implements the role/town matrix.
- No service calls `VerificationService.authorize()`.
- Every town-sensitive controller route has explicit authorization metadata.
- `AuthService` contains no direct JWT signing, token hashing/generation, or bcrypt comparison.
- Logout is no longer public and never decodes an unverified bearer token to determine identity.
- Existing endpoint response shapes remain compatible unless security requires the new JWT `purpose` claim internally.
