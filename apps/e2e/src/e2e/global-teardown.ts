import { env } from '../config/env';
import { CaptureClient } from '../platform/channels/capture';

/** Best-effort cleanup: leave the capture store empty after the run. */
export default async function globalTeardown(): Promise<void> {
  const captures = new CaptureClient(env.MOCK_BASE_URL);
  await captures.clear().catch(() => {});
}
