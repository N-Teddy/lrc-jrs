import { Injectable, Logger } from '@nestjs/common';
import { ActivitiesSeeder } from './seeders/activities.seeder';
import { TownsSeeder } from './seeders/towns.seeder';
import { printTransfers, TransfersSeeder } from './seeders/transfers.seeder';
import { type SeededUserSummary, UsersSeeder } from './seeders/users.seeder';

@Injectable()
export class SeedService {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly towns: TownsSeeder,
    private readonly users: UsersSeeder,
    private readonly activities: ActivitiesSeeder,
    private readonly transfers: TransfersSeeder,
  ) {}

  /** Production only gets the towns and the first coordinator. */
  async run({
    production,
    clean,
  }: {
    production: boolean;
    clean: boolean;
  }): Promise<void> {
    this.logger.log(
      `Seeding ${production ? 'production' : 'development'} data (clean: ${clean})`,
    );
    const townMap = await this.towns.seed({ clean });
    const users = await this.users.seed(townMap, { clean, production });

    if (!production) {
      const { totalActivities, totalAttendances } = await this.activities.seed(
        townMap,
        { clean },
      );
      this.logger.log(
        `Seeded ${totalActivities} activities and ${totalAttendances} attendance sheets.`,
      );
      printTransfers(await this.transfers.seed(townMap, { clean }));
    }

    this.printUsers(users);
    this.logger.log('Seeding completed.');
  }

  private printUsers(users: SeededUserSummary[]): void {
    if (!users.length) return;
    console.log('\nPeople who can sign in:\n');
    console.table(
      users.map((user) => ({
        Name: user.fullName,
        Role: user.role,
        Town: user.townCode,
        Phone: user.phoneNumber,
        Email: user.email,
        Password: user.isTemporary
          ? `Temporary, email ${user.emailSent ? 'sent' : 'NOT sent'}`
          : 'Permanent',
      })),
    );
  }
}
