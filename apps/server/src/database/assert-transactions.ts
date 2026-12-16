import type { Connection } from 'mongoose';

/** Stops the start when MongoDB can't run the transactions the server needs. */
export async function assertTransactionsSupported(
  connection: Connection,
): Promise<void> {
  const hello: { setName?: string; msg?: string } | undefined =
    await connection.db?.admin().command({ hello: 1 });
  const isReplicaSet = Boolean(hello?.setName);
  const isShardedCluster = hello?.msg === 'isdbgrid';
  if (isReplicaSet || isShardedCluster) return;
  throw new Error(
    'MongoDB must run as a replica set. On this machine: stop MongoDB, start it with "pnpm mongo:start", then run "pnpm mongo:init" once.',
  );
}
