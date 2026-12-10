# JRS member intake

Mobile web app built with React, TypeScript and Vite. Members open a link from the desktop app, enter their details, review them and submit them to their community leaders. English and French are supported, with the browser language used initially.

## Designs

Open [the screen gallery](design/index.html) to view all nine generated mobile mockups. Individual PNGs are in `design/screens/`; the complete prompts and generation mode are in `design/prompts.json`. The images were generated before implementation using the built-in image generation tool.

The screens are invitation-code entry, welcome, personal details, contact details, community details, review, confirmation, unavailable invitation and connection failure. Loading, field errors, offline warnings and submission errors are states within those screens.

The app uses the desktop’s Plus Jakarta Sans fonts, ivory `#FAF7F2` canvas, terracotta `#B85028` actions, forest green `#486B52` accents, warm borders and existing community illustration. The production UI uses accessible HTML controls, rather than screen mockups as page backgrounds.

## Run locally

From the repository root:

```sh
pnpm install
pnpm intake
```

Open `http://localhost:5174/r/<token>` with a real token created in the desktop app. The root URL accepts either an invitation code or a full invitation link. The Vite server also listens on the local network for phone testing.

The default development proxy forwards `/api` to `http://localhost:3000`, matching the server’s example configuration. If your server uses another port, copy `.env.example` to `.env.local` and set `INTAKE_API_PROXY` to its origin. `VITE_API_URL` must include the API prefix and defaults to `/api`.

## Existing intake contract

| Source | Behavior used by this app |
| --- | --- |
| `apps/desktop/src/features/members/components/intake-links/intake-links.utils.ts` | Shares `/r/:token` links; defaults locally to port 5174; supports a configured `VITE_INTAKE_URL`. |
| `apps/server/src/modules/registration-links/controllers/public-registration.controller.ts` | Public `GET` and `POST /api/public/registration/:token`; no login required. |
| `apps/server/src/modules/registration-links/services/public-registration.service.ts` | Returns invitation metadata, its town, available towns, expiry and active status. A submission creates a member pending leader review and returns a reference code. |
| `apps/server/src/modules/registration-links/dto/public-submit-member.dto.ts` | Requires full name, phone number and birth date. Supports optional email, gender, joining date, note, town and avatar. |
| `packages/shared/src/constants/roles.constant.ts` | Member eligibility is ages 18–30 inclusive. The frontend reuses this rule; the server remains authoritative. |
| `apps/desktop/src/features/members/components/PendingIntakeReviewsModal.tsx` | Leaders review submissions in the desktop. Submission does not activate app access. |

The UI accepts a nine-digit Cameroon phone number with an optional pasted `+237` prefix and submits it with `+237`. The server normalizes it. Empty optional fields are omitted. A native month picker’s `YYYY-MM` value is converted to the server’s `MM-YYYY` integration date. Town options come from the public invitation response, with the invitation’s town selected initially. JPG and PNG uploads are limited to 5 MB in this client and sent as multipart field `avatar`.

Errors are interpreted using the server’s `errorCode`, including duplicate members, submissions already awaiting review, ineligible age, expired or disabled invitations, and exhausted links. The metadata response combines expiry and exhausted usage in `isExpired`; the UI distinguishes the reason where the expiry date or a submission error makes it known.

## Mobile behavior

Single-column steps, native date/month/select controls, autofill hints, 16px input text, visible back buttons and browser history support keep the form usable on phone browsers. Primary controls are at least 48px tall. The layout supports 320px phones and wider tablet/desktop viewports, safe areas, keyboard scrolling, focus feedback and reduced motion.

Draft fields and the selected photo stay in memory when moving between steps or recovering from network errors. Reloading or closing the page clears the draft. There is no offline queue; an internet connection is needed to load an invitation and submit. POST requests are not retried automatically because a lost response may still represent a successful submission. A manual retry can return the server’s pending-registration message. Reference codes can be copied, but there is no public status-tracking endpoint.

## Validate

```sh
pnpm --filter @jrs/intake check-types
pnpm --filter @jrs/intake build
pnpm exec biome check apps/intake/src apps/intake/vite.config.ts
pnpm --filter @jrs/e2e exec playwright install chromium webkit
pnpm --filter @jrs/e2e test:intake
```

The dedicated browser tests use the existing E2E workspace, with mobile Chromium and WebKit profiles. They intercept the public API with responses matching the current server contract, so no database or notification provider is required. Live backend/provider integration and physical-device testing remain separate checks.

## Deploy

Build `@jrs/intake` and serve `apps/intake/dist` as a static site. Set `VITE_API_URL` to the deployed API’s HTTPS URL including `/api`, or configure a same-origin reverse proxy. The development proxy does not exist in the production build.

Configure the static host to serve `index.html` for `/r/:token`; a Vercel rewrite is included. Set the desktop’s `VITE_INTAKE_URL` to the deployed intake origin before building the desktop app. No deployment or changes to server/desktop behavior are included here.
