import { TownsService } from '../../../src/modules/towns/towns.service';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Town } from '../../../src/database/schemas';
import { Types } from 'mongoose';

describe('TownsService', () => {
  let service: TownsService;
  let mockTownModel: any;

  beforeEach(async () => {
    jest.clearAllMocks();

    mockTownModel = {
      find: jest.fn().mockReturnThis(),
      findById: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TownsService,
        { provide: getModelToken(Town.name), useValue: mockTownModel },
      ],
    }).compile();

    service = module.get<TownsService>(TownsService);
  });

  describe('findAll', () => {
    it('should return all towns sorted by name', async () => {
      const towns = [
        { _id: new Types.ObjectId(), name: 'Douala', code: 'DLA', activePcCount: 2, createdAt: new Date(), updatedAt: new Date() },
        { _id: new Types.ObjectId(), name: 'Yaoundé', code: 'YDE', activePcCount: 1, createdAt: new Date(), updatedAt: new Date() },
      ];
      mockTownModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(towns) }),
      });

      const result = await service.findAll();

      expect(result).toHaveLength(2);
      expect(result[0].name).toBe('Douala');
      expect(result[0].code).toBe('DLA');
      expect(result[0].activePcCount).toBe(2);
      expect(result[0].id).toBe(towns[0]._id.toString());
    });

    it('should return empty array when no towns', async () => {
      mockTownModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
      });

      const result = await service.findAll();
      expect(result).toEqual([]);
    });
  });

  describe('findById', () => {
    it('should return town document when found', async () => {
      const town = { _id: new Types.ObjectId(), name: 'Douala', code: 'DLA' };
      mockTownModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });

      const result = await service.findById(town._id.toString());
      expect(result).toEqual(town);
    });

    it('should return null when not found', async () => {
      mockTownModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });

      const result = await service.findById(new Types.ObjectId().toString());
      expect(result).toBeNull();
    });
  });
});