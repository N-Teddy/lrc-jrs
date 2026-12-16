import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import {
  PublicRateLimitRecord,
  PublicRateLimitSchema,
} from '../../database/schemas/public-rate-limit.schema';
import { PublicAuthRateLimitGuard } from '../guards/public-auth-rate-limit.guard';
import { PublicRateLimitService } from './public-rate-limit.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: PublicRateLimitRecord.name, schema: PublicRateLimitSchema },
    ]),
  ],
  providers: [
    PublicRateLimitService,
    { provide: APP_GUARD, useClass: PublicAuthRateLimitGuard },
  ],
  exports: [PublicRateLimitService],
})
export class PublicAuthRateLimitModule {}
