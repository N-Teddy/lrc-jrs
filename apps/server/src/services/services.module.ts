import { Global, Module } from '@nestjs/common';
import { DriveService } from './drive.service';
import { MediaService } from './media.service';

@Global()
@Module({
  providers: [DriveService, MediaService],
  exports: [DriveService, MediaService],
})
export class ServicesModule {}
