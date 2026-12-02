import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DriveService } from './drive.service';
import { MediaService } from './media.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [DriveService, MediaService],
  exports: [DriveService, MediaService],
})
export class ServicesModule {}
