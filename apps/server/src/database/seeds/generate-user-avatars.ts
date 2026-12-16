import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { MediaService } from '../../modules/media/media.service';
import { User, type UserDocument } from '../schemas';
import { runSeedCommand } from './run-seed-command';

/** Usage: seed:avatars [--missing-only] [--clean] */
const missingOnly =
  process.argv.includes('--missing-only') && !process.argv.includes('--force');
const clean = process.argv.includes('--clean');

runSeedCommand('GenerateAvatars', async (app, logger) => {
  if (clean) {
    await fs.rm(path.join(process.cwd(), 'uploads', 'avatars'), {
      recursive: true,
      force: true,
    });
    logger.log('Removed the old avatar files.');
  }

  // `null` also matches people without the field.
  const users = await app
    .get<Model<UserDocument>>(getModelToken(User.name))
    .find(missingOnly ? { avatarUrl: { $in: [null, ''] } } : {})
    .exec();
  const media = app.get(MediaService);
  let failed = 0;
  for (const user of users) {
    try {
      user.avatarUrl = await media.generateAndSaveDefaultAvatar(
        user.fullName,
        user.phoneNumber || user._id.toString(),
        user.gender,
      );
      await user.save();
    } catch (error) {
      failed++;
      logger.error(`No avatar for ${user._id}: ${error}`);
    }
  }
  logger.log(`Updated ${users.length - failed} of ${users.length} avatars.`);
});
