import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Activity, ActivitySchema } from '../../database/schemas';
import { UsersModule } from '../users/users.module';
import { RetentionService } from './retention.service';

@Module({
  imports: [
    UsersModule,
    MongooseModule.forFeature([
      { name: Activity.name, schema: ActivitySchema },
    ]),
  ],
  providers: [RetentionService],
})
export class RetentionModule {}
