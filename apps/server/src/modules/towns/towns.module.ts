import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Town, TownSchema, User, UserSchema } from '../../database/schemas';
import { TownsController } from './towns.controller';
import { TownsService } from './towns.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Town.name, schema: TownSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [TownsController],
  providers: [TownsService],
  exports: [MongooseModule, TownsService],
})
export class TownsModule {}
