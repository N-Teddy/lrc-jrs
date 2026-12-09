import { env } from '../config/env';
import { CaptureClient } from '../platform/channels/capture';

/**
 * Runs before the suite. Playwright starts webServer processes first, so the
 * mock gateway and API should already be booting/booted; we just verify the
 * mock boundary is reachable and start from a clean capture slate.
 */
export default async function globalSetup(): Promise<void> {
  const captures = new CaptureClient(env.MOCK_BASE_URL);

  const deadline = Date.now() + 30_000;
  let healthy = false;
  while (Date.now() < deadline) {
    if (await captures.health()) {
      healthy = true;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  if (!healthy) {
    console.warn(
      `[e2e] Mock gateway not reachable at ${env.MOCK_BASE_URL} — ` +
        'channel-capture assertions will fail until it is up.',
    );
    return;
  }

  await captures.clear().catch(() => {});
}
