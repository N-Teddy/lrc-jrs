import { MongoClient } from 'mongodb';
import { env } from '../config/env';

/**
 * Moves the expiry of the newest reset code of the account with this email
 * into the past. Codes live ten minutes, too long for a test to wait.
 */
export async function expireLatestResetCode(email: string): Promise<void> {
  const client = new MongoClient(env.E2E_MONGODB_URI, {
    directConnection: true,
  });
  try {
    const db = client.db();
    const user = await db
      .collection('users')
      .findOne({ email: email.toLowerCase() }, { projection: { _id: 1 } });
    if (!user) throw new Error(`No account with email ${email}`);
    const [latest] = await db
      .collection('passwordresettokens')
      .find({ userId: user._id })
      .sort({ createdAt: -1 })
      .limit(1)
      .toArray();
    if (!latest) throw new Error(`No reset code for ${email}`);
    await db
      .collection('passwordresettokens')
      .updateOne(
        { _id: latest._id },
        { $set: { expiresAt: new Date(Date.now() - 60_000) } },
      );
  } finally {
    await client.close();
  }
}
