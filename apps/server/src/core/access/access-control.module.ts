import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Activity,
  ActivitySchema,
  RegistrationLink,
  RegistrationLinkSchema,
  Town,
  TownSchema,
  User,
  UserSchema,
} from '../../database/schemas';
import { ResourceTownResolverService } from './resource-town-resolver.service';

@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Town.name, schema: TownSchema },
      { name: User.name, schema: UserSchema },
      { name: Activity.name, schema: ActivitySchema },
      { name: RegistrationLink.name, schema: RegistrationLinkSchema },
    ]),
  ],
  providers: [ResourceTownResolverService],
  exports: [ResourceTownResolverService],
})
export class AccessControlModule {}
