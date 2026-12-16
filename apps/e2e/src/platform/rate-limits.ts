import { MongoClient } from 'mongodb';
import { env } from '../config/env';

/**
 * Forgets how often each address and account asked for something. The server
 * allows six sign-ins a minute per account; the suite needs more in total, but
 * never within one test.
 */
export async function resetRateLimits(): Promise<void> {
  const client = new MongoClient(env.E2E_MONGODB_URI, {
    directConnection: true,
  });
  try {
    await client.db().collection('public_rate_limits').deleteMany({});
  } finally {
    await client.close();
  }
}
