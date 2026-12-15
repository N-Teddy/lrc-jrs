# LRC JRS Desktop

The desktop app is a Tauri 2 application with a React, TypeScript and Vite frontend. It shares API and UI code from `packages/client-core` and `packages/shared`.

## Requirements

- Node.js 22 or newer
- pnpm 11.25.0 (the version pinned by the workspace)
- Rust and Cargo
- The native build tools and system libraries required by Tauri for your operating system. See the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

## Install and run

Run these commands from the repository root:

```sh
pnpm install
pnpm desktop
```

`pnpm desktop` starts the Tauri development app. Its launcher selects an available local Vite port beginning at 1420 if that port is already in use. To run only the web frontend in a browser, use `pnpm --filter @jrs/desktop dev`.

## Build and checks

```sh
pnpm --filter @jrs/desktop build
pnpm --filter @jrs/desktop check-types
```

The Tauri CLI is available through the desktop package:

```sh
pnpm --filter @jrs/desktop tauri build
```

## Environment

Vite reads desktop environment variables from `apps/desktop/.env*` files. Common optional settings are:

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Base URL for the JRS API |
| `VITE_INTAKE_URL` | Public member intake URL |
| `VITE_SENTRY_DSN` | Frontend error reporting DSN |
| `VITE_SENTRY_ENVIRONMENT` | Error reporting environment name |

The app can run without Sentry configuration. Keep secrets out of `VITE_*` variables because Vite embeds them in frontend code.
