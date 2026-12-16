import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Town, TownSchema } from '../database/schemas';
import { TownLookup } from './town-lookup.service';
import { UnitOfWork } from './unit-of-work.service';

@Global()
@Module({
  imports: [
    MongooseModule.forFeature([{ name: Town.name, schema: TownSchema }]),
  ],
  providers: [TownLookup, UnitOfWork],
  exports: [TownLookup, UnitOfWork],
})
export class SharedModule {}
