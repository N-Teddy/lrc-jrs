# @jrs/e2e

Black-box end-to-end tests for `@jrs/server`. Tests exercise the HTTP API only
— no NestJS services or Mongoose models are imported — so they keep passing
through internal refactors as long as the API contract and domain rules hold.

## How it runs

`playwright.config.ts` declares two `webServer` processes:

1. **Mock gateway** (`src/mocks/server.mjs`) — captures everything the server
   would send to third parties:
   - JiFiHub-shaped WhatsApp endpoints (`/whatsapp/contacts/:phone`,
     `/whatsapp/messages/text`)
   - Expo push endpoint (`/expo/push/send`)
   - A minimal SMTP sink on port 11025 for nodemailer email
   - Capture API: `GET /__captures`, `DELETE /__captures`, `GET /__health`

2. **API server** — `pnpm seed:e2e && pnpm build && node dist/main` in
   `apps/server` with `E2E_MODE=true`, `MEDIA_DOCUMENT_PROVIDER=memory`,
   `WHATSAPP_DELIVERY_MODE=live`, and all external URLs pointed at the mock
   gateway. The seed drops and recreates the dedicated `lrc-jrs-e2e` Mongo
   database with deterministic fixtures (AP, PCs in DLA/YDE, MEMBERs,
   a temporary-password user).

## Layout

```
src/config/env.ts            # zod-validated environment
src/platform/                # HTTP/domain helpers (api client, auth, assertions,
                             # towns, data builders, multipart, permissions matrix)
src/platform/channels/       # capture client for the mock gateway
src/fixtures/                # seeded principals + Playwright fixtures
src/mocks/server.mjs         # mock gateway (WhatsApp/Expo/SMTP)
src/e2e/                     # Playwright global setup/teardown
tests/                       # specs (added incrementally)
```

## Commands

```bash
pnpm --filter @jrs/e2e test          # run the suite (boots mocks + server + seed)
pnpm --filter @jrs/e2e test:ui       # Playwright UI mode
pnpm --filter @jrs/e2e check-types     # tsc --noEmit
pnpm --filter @jrs/server seed:e2e   # reseed the E2E database manually
```

## Conventions

- Specs live under `tests/<domain>/` mirroring API resources
  (`01-auth`, `02-users`, `03-activities`, ...).
- Every endpoint gets permission coverage via
  `src/platform/permissions.ts` (`ROUTE_PERMISSION_MATRIX`) plus focused
  role/town-scope cases inside its spec.
- Assert the response envelope (`success`, `statusCode`, `successCode` /
  `errorCode`) via `expectSuccessResponse` / `expectAppError` — never
  internal service state.
- Async deliveries (OTP emails, WhatsApp, push) are asserted through
  `CaptureClient.waitFor*` polling, never assumed synchronous.
