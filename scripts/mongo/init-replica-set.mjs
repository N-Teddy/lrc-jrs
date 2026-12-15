// Turns the local MongoDB into a replica set with one member, which the server
// needs for transactions. Run once: `pnpm mongo:init`. Running it again is safe,
// and stored data is not touched.
import { createRequire } from 'node:module';

const require = createRequire(
  new URL('../../apps/server/package.json', import.meta.url),
);
const { MongoClient } = require('mongoose').mongo;

const NOT_YET_INITIALIZED = 94;
const NO_REPLICATION_ENABLED = 76;
const WAIT_MS = 30_000;

const port = process.argv[2] ?? '27017';
const host = `127.0.0.1:${port}`;

async function readStatus(admin) {
  try {
    await admin.command({ replSetGetStatus: 1 });
    return 'ready';
  } catch (error) {
    if (error.code === NOT_YET_INITIALIZED) return 'uninitialized';
    if (error.code === NO_REPLICATION_ENABLED) return 'standalone';
    throw error;
  }
}

async function waitForPrimary(admin) {
  const deadline = Date.now() + WAIT_MS;
  while (Date.now() < deadline) {
    if ((await admin.command({ hello: 1 })).isWritablePrimary) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('The replica set did not become ready in time.');
}

const client = new MongoClient(`mongodb://${host}/?directConnection=true`, {
  serverSelectionTimeoutMS: WAIT_MS,
});
try {
  const admin = client.db('admin');
  const status = await readStatus(admin);
  if (status === 'standalone') {
    throw new Error(
      'MongoDB is running without a replica set. Run "pnpm mongo:stop", then "pnpm mongo:start", then this command again.',
    );
  }
  if (status === 'uninitialized') {
    await admin.command({
      replSetInitiate: { _id: 'rs0', members: [{ _id: 0, host }] },
    });
  }
  await waitForPrimary(admin);
  console.log(
    status === 'ready'
      ? `[OK] The replica set on ${host} was already set up.`
      : `[OK] The replica set on ${host} is ready.`,
  );
} catch (error) {
  console.error(`[ERROR] ${error.message}`);
  process.exitCode = 1;
} finally {
  await client.close();
}
