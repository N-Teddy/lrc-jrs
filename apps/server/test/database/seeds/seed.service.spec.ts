import { SeedService } from '../../../src/database/seeds/seed.service';
import { Test, TestingModule } from '@nestjs/testing';
import { TownsSeeder } from '../../../src/database/seeds/seeders/towns.seeder';
import { UsersSeeder } from '../../../src/database/seeds/seeders/users.seeder';
import { ActivitiesSeeder } from '../../../src/database/seeds/seeders/activities.seeder';
import { TransfersSeeder } from '../../../src/database/seeds/seeders/transfers.seeder';

jest.mock('../../../src/database/seeds/seeders/towns.seeder');
jest.mock('../../../src/database/seeds/seeders/users.seeder');
jest.mock('../../../src/database/seeds/seeders/activities.seeder');
jest.mock('../../../src/database/seeds/seeders/transfers.seeder');

describe('SeedService', () => {
  let service: SeedService;
  let mockTownsSeeder: Partial<TownsSeeder>;
  let mockUsersSeeder: Partial<UsersSeeder>;
  let mockActivitiesSeeder: Partial<ActivitiesSeeder>;
  let mockTransfersSeeder: Partial<TransfersSeeder>;

  beforeEach(async () => {
    jest.clearAllMocks();

    mockTownsSeeder = { seed: jest.fn().mockResolvedValue(new Map()) };
    mockUsersSeeder = { seed: jest.fn().mockResolvedValue([]) };
    mockActivitiesSeeder = { seed: jest.fn().mockResolvedValue({ totalActivities: 10, totalAttendances: 5 }) };
    mockTransfersSeeder = { seed: jest.fn().mockResolvedValue({ transferredMembersCount: 5, totalTransfersCount: 10, summaries: [] }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SeedService,
        { provide: TownsSeeder, useValue: mockTownsSeeder },
        { provide: UsersSeeder, useValue: mockUsersSeeder },
        { provide: ActivitiesSeeder, useValue: mockActivitiesSeeder },
        { provide: TransfersSeeder, useValue: mockTransfersSeeder },
      ],
    }).compile();

    service = module.get<SeedService>(SeedService);
  });

  describe('run', () => {
    it('should run all phases in dev mode', async () => {
      await service.run({ mode: 'dev', clean: true });

      expect(mockTownsSeeder.seed).toHaveBeenCalledWith({ clean: true });
      expect(mockUsersSeeder.seed).toHaveBeenCalledWith(expect.any(Map), { clean: true, mode: 'dev', defaultPassword: undefined });
      expect(mockActivitiesSeeder.seed).toHaveBeenCalledWith(expect.any(Map), { clean: true });
      expect(mockTransfersSeeder.seed).toHaveBeenCalledWith(expect.any(Map), { clean: true });
    });

    it('should skip activities and transfers in prod mode', async () => {
      await service.run({ mode: 'prod', clean: false });

      expect(mockTownsSeeder.seed).toHaveBeenCalledWith({ clean: false });
      expect(mockUsersSeeder.seed).toHaveBeenCalledWith(expect.any(Map), { clean: false, mode: 'prod', defaultPassword: undefined });
      expect(mockActivitiesSeeder.seed).not.toHaveBeenCalled();
      expect(mockTransfersSeeder.seed).not.toHaveBeenCalled();
    });

    it('should use default password when provided', async () => {
      await service.run({ mode: 'dev', clean: true, defaultPassword: 'custom-pass' });

      expect(mockUsersSeeder.seed).toHaveBeenCalledWith(
        expect.any(Map),
        { clean: true, mode: 'dev', defaultPassword: 'custom-pass' },
      );
    });

    it('should throw on error', async () => {
      mockTownsSeeder.seed.mockRejectedValueOnce(new Error('Seeding failed'));

      await expect(service.run({ mode: 'dev' })).rejects.toThrow('Seeding failed');
    });
  });
});