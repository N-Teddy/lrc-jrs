import { UserRole } from '@jrs/shared';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import { PhoneSanitizer } from '../../../src/core/utils/phone-sanitizer.util';
import { User } from '../../../src/database/schemas';
import { ProductionInitService } from '../../../src/database/seeds/production-init.service';
import { TownsSeeder } from '../../../src/database/seeds/seeders/towns.seeder';
import { UsersSeeder } from '../../../src/database/seeds/seeders/users.seeder';
import { UsersService } from '../../../src/modules/users/users.service';
import { MediaService } from '../../../src/services/media.service';
import { VerificationService } from '../../../src/shared/verification.service';

jest.mock('../../../src/database/seeds/seeders/towns.seeder');
jest.mock('../../../src/database/seeds/seeders/users.seeder');
jest.mock('../../../src/core/utils/phone-sanitizer.util');

const mockedPhoneSanitizer = PhoneSanitizer as jest.Mocked<
  typeof PhoneSanitizer
>;

describe('ProductionInitService', () => {
  let service: ProductionInitService;
  let mockTownsSeeder: Partial<TownsSeeder>;
  let mockUsersSeeder: Partial<UsersSeeder>;
  let mockUsersService: Partial<UsersService>;
  let mockMediaService: Partial<MediaService>;
  let mockVerificationService: { require: jest.Mock };

  beforeEach(async () => {
    jest.clearAllMocks();

    mockedPhoneSanitizer.toInternationalDigits.mockReturnValue('237693087159');

    mockTownsSeeder = {
      seed: jest
        .fn()
        .mockResolvedValue(new Map([['DLA', new Types.ObjectId()]])),
    };
    mockUsersSeeder = { seed: jest.fn().mockResolvedValue([]) };
    mockUsersService = {
      findUsersWithoutAvatars: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue(undefined),
    };
    mockVerificationService = {
      require: jest.fn().mockResolvedValue(null),
    };
    mockMediaService = {
      generateAndSaveDefaultAvatar: jest
        .fn()
        .mockResolvedValue('https://avatar.svg'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductionInitService,
        { provide: TownsSeeder, useValue: mockTownsSeeder },
        { provide: UsersSeeder, useValue: mockUsersSeeder },
        { provide: UsersService, useValue: mockUsersService },
        { provide: MediaService, useValue: mockMediaService },
        { provide: getModelToken(User.name), useValue: {} },
        { provide: VerificationService, useValue: mockVerificationService },
      ],
    }).compile();

    service = module.get<ProductionInitService>(ProductionInitService);
  });

  describe('onApplicationBootstrap', () => {
    it('should seed towns with clean=false', async () => {
      await service.onApplicationBootstrap();
      expect(mockTownsSeeder.seed).toHaveBeenCalledWith({ clean: false });
    });

    it('should create PC Teddy when not exists', async () => {
      const userSummary = {
        phoneNumber: '237693087159',
        password: 'temp-pass',
      };
      mockUsersSeeder.seed.mockResolvedValue([userSummary]);

      await service.onApplicationBootstrap();

      expect(mockVerificationService.require).toHaveBeenCalledWith(
        expect.anything(),
        { phoneNumber: '237693087159' },
        { required: false },
      );
      expect(mockUsersSeeder.seed).toHaveBeenCalledWith(expect.any(Map), {
        clean: false,
        mode: 'prod',
      });
    });

    it('should skip user creation when PC Teddy exists', async () => {
      const existingUser = {
        _id: new Types.ObjectId(),
        email: 'teddy@test.com',
        account: { allowedReadTownIds: ['town-1'] },
        avatarUrl: 'https://valid-avatar.svg',
      };
      mockVerificationService.require.mockResolvedValue(existingUser);

      await service.onApplicationBootstrap();

      expect(mockUsersSeeder.seed).not.toHaveBeenCalled();
    });

    it('should sync missing town scopes for existing PC Teddy', async () => {
      const townMap = new Map([
        ['DLA', new Types.ObjectId()],
        ['YDE', new Types.ObjectId()],
      ]);
      mockTownsSeeder.seed.mockResolvedValue(townMap);

      const existingUser = {
        _id: new Types.ObjectId(),
        email: 'teddy@test.com',
        account: { allowedReadTownIds: ['town-1'] },
        avatarUrl: 'https://valid-avatar.svg',
      };
      mockVerificationService.require.mockResolvedValue(existingUser);
      mockUsersService.update.mockResolvedValue(undefined);

      await service.onApplicationBootstrap();

      expect(mockUsersService.update).toHaveBeenCalledWith(
        existingUser._id,
        expect.objectContaining({
          account: expect.objectContaining({
            allowedReadTownIds: Array.from(townMap.values()).map((id) =>
              id.toString(),
            ),
          }),
        }),
      );
    });

    it('should fix broken avatar for existing PC Teddy', async () => {
      const existingUser = {
        _id: new Types.ObjectId(),
        email: 'teddy@test.com',
        fullName: 'Teddy',
        gender: 'MALE',
        account: { allowedReadTownIds: ['town-1', 'town-2'] },
        avatarUrl: 'https://cloudinary.com/raw/upload/avatar.svg',
      };
      mockVerificationService.require.mockResolvedValue(existingUser);
      mockUsersService.update.mockResolvedValue(undefined);

      await service.onApplicationBootstrap();

      expect(
        mockMediaService.generateAndSaveDefaultAvatar,
      ).toHaveBeenCalledWith('Teddy', '237693087159', 'MALE');
      expect(mockUsersService.update).toHaveBeenCalledWith(
        existingUser._id,
        expect.objectContaining({ avatarUrl: 'https://avatar.svg' }),
      );
    });

    it('should generate avatars for users without avatars', async () => {
      const usersNeedingAvatars = [
        {
          _id: new Types.ObjectId(),
          fullName: 'User 1',
          phoneNumber: '237699999999',
          gender: 'MALE',
        },
        {
          _id: new Types.ObjectId(),
          fullName: 'User 2',
          phoneNumber: '237688888888',
          gender: 'FEMALE',
        },
      ];
      mockUsersService.findUsersWithoutAvatars.mockResolvedValue(
        usersNeedingAvatars,
      );
      mockUsersService.update.mockResolvedValue(undefined);

      await service.onApplicationBootstrap();

      expect(
        mockMediaService.generateAndSaveDefaultAvatar,
      ).toHaveBeenCalledTimes(2);
      expect(mockUsersService.update).toHaveBeenCalledTimes(2);
    });

    it('should handle errors gracefully and not throw', async () => {
      mockTownsSeeder.seed.mockRejectedValueOnce(new Error('DB error'));

      await expect(service.onApplicationBootstrap()).resolves.not.toThrow();
    });

    it('should not update user when no changes needed', async () => {
      const townMap = new Map<string, Types.ObjectId>([
        ['DLA', new Types.ObjectId()],
        ['YDE', new Types.ObjectId()],
      ]);
      const existingUser = {
        _id: new Types.ObjectId(),
        email: 'teddy@test.com',
        account: {
          allowedReadTownIds: Array.from(townMap.values()).map((id) =>
            id.toString(),
          ),
        },
        avatarUrl: 'https://valid-avatar.svg',
      };
      mockVerificationService.require.mockResolvedValue(existingUser);
      mockTownsSeeder.seed.mockResolvedValue(townMap);

      await service.onApplicationBootstrap();

      expect(mockUsersService.update).not.toHaveBeenCalled();
    });
  });
});
