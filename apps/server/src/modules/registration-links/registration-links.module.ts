import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  RegistrationLink,
  RegistrationLinkSchema,
  Town,
  TownSchema,
  User,
  UserSchema,
} from '../../database/schemas';
import { PublicRegistrationController } from './controllers/public-registration.controller';
import { RegistrationLinksController } from './controllers/registration-links.controller';
import { PublicRegistrationService } from './services/public-registration.service';
import { RegistrationLinksService } from './services/registration-links.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: RegistrationLink.name, schema: RegistrationLinkSchema },
      { name: User.name, schema: UserSchema },
      { name: Town.name, schema: TownSchema },
    ]),
  ],
  controllers: [RegistrationLinksController, PublicRegistrationController],
  providers: [RegistrationLinksService, PublicRegistrationService],
  exports: [RegistrationLinksService],
})
export class RegistrationLinksModule {}
