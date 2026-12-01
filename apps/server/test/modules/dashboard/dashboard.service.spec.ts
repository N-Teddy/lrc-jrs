import { DashboardService } from '../../../src/modules/dashboard/dashboard.service';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { User, Town, Activity, Attendance } from '../../../src/database/schemas';
import { BirthdayReminderService } from '../../../src/modules/users/birthday-reminder.service';
import { Types } from 'mongoose';
import { UserRole, ActivityStatus, ActivityType, IntakeStatus } from '@jrs/shared';

const createMockUserDoc = (overrides = {}) => ({
  _id: new Types.ObjectId(),
  fullName: 'Test User',
  phoneNumber: '237693087159',
  email: 'test@example.com',
  gender: 'MALE',
  dateOfBirth: '2000-01-01',
  isJr: true,
  role: UserRole.MEMBER,
  isActivePC: false,
  homeTownId: new Types.ObjectId(),
  account: { hasAppAccess: true, isAccessRevoked: false, status: 'ACTIVE' },
  ...overrides,
});

const createMockTownDoc = (overrides = {}) => ({
  _id: new Types.ObjectId(),
  name: 'Douala',
  code: 'DLA',
  ...overrides,
});

const createMockActivityDoc = (overrides = {}) => ({
  _id: new Types.ObjectId(),
  title: 'Test Activity',
  activityType: ActivityType.MONTHLY_MEETING,
  startDate: new Date(Date.now() + 86400000),
  endDate: new Date(Date.now() + 90000000),
  townId: new Types.ObjectId(),
  hostTownId: new Types.ObjectId(),
  includedTownIds: [],
  status: ActivityStatus.SCHEDULED,
  isDeleted: false,
  report: { fileId: null },
  reports: [],
  notes: '',
  isAttendanceLocked: false,
  ...overrides,
});

const createMockAttendanceDoc = (overrides = {}) => ({
  _id: new Types.ObjectId(),
  activityId: new Types.ObjectId(),
  attendees: [],
  recordedBy: new Types.ObjectId(),
  recordedAt: new Date(),
  ...overrides,
});

describe('DashboardService', () => {
  let service: DashboardService;
  let mockUserModel: any;
  let mockTownModel: any;
  let mockActivityModel: any;
  let mockAttendanceModel: any;
  let mockBirthdayReminderService: Partial<BirthdayReminderService>;

  beforeEach(async () => {
    jest.clearAllMocks();

    mockUserModel = {
      findById: jest.fn().mockReturnThis(),
      findOne: jest.fn().mockReturnThis(),
      find: jest.fn().mockReturnThis(),
      countDocuments: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([]),
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
    };

    mockTownModel = {
      findById: jest.fn().mockReturnThis(),
      findOne: jest.fn().mockReturnThis(),
      find: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([]),
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
    };

    mockActivityModel = {
      findById: jest.fn().mockReturnThis(),
      findOne: jest.fn().mockReturnThis(),
      find: jest.fn().mockReturnThis(),
      countDocuments: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([]),
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
    };

    mockAttendanceModel = {
      findById: jest.fn().mockReturnThis(),
      findOne: jest.fn().mockReturnThis(),
      find: jest.fn().mockReturnThis(),
      countDocuments: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([]),
      populate: jest.fn().mockReturnThis(),
    };

    mockBirthdayReminderService = {
      getUpcomingBirthdays: jest.fn().mockResolvedValue({
        upcomingBirthdays: [],
        hasBirthdayToday: false,
        todayCelebrants: [],
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: getModelToken(User.name), useValue: mockUserModel },
        { provide: getModelToken(Town.name), useValue: mockTownModel },
        { provide: getModelToken(Activity.name), useValue: mockActivityModel },
        { provide: getModelToken(Attendance.name), useValue: mockAttendanceModel },
        { provide: BirthdayReminderService, useValue: mockBirthdayReminderService },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);
  });

  describe('resolveTownObjectId', () => {
    it('should return null for all/national/empty', async () => {
      expect(await service.resolveTownObjectId('all')).toBeNull();
      expect(await service.resolveTownObjectId('national')).toBeNull();
      expect(await service.resolveTownObjectId('')).toBeNull();
      expect(await service.resolveTownObjectId(undefined as any)).toBeNull();
    });

    it('should return ObjectId for valid 24-char hex', async () => {
      const id = new Types.ObjectId().toString();
      const result = await service.resolveTownObjectId(id);
      expect(result).toEqual(new Types.ObjectId(id));
    });

    it('should find town by code (case-insensitive)', async () => {
      const town = createMockTownDoc({ code: 'DLA' });
      mockTownModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });

      const result = await service.resolveTownObjectId('dla');
      expect(result).toEqual(town._id);
    });
  });

  describe('computeDateRange', () => {
    it('should compute month range', async () => {
      const range = (service as any).computeDateRange('month', 2024, 6);
      expect(range.startDate).toEqual(new Date(Date.UTC(2024, 5, 1, 0, 0, 0)));
      expect(range.endDate).toEqual(new Date(Date.UTC(2024, 6, 1, 0, 0, 0)));
    });

    it('should compute quarter range', async () => {
      const range = (service as any).computeDateRange('quarter', 2024);
      // Current quarter based on current date
      const now = new Date();
      const currentQuarter = Math.floor(now.getMonth() / 3);
      const startMonth = currentQuarter * 3;
      expect(range.startDate).toEqual(new Date(Date.UTC(2024, startMonth, 1, 0, 0, 0)));
      expect(range.endDate).toEqual(new Date(Date.UTC(2024, startMonth + 3, 1, 0, 0, 0)));
    });

    it('should compute year range', async () => {
      const range = (service as any).computeDateRange('year', 2024);
      expect(range.startDate).toEqual(new Date(Date.UTC(2024, 0, 1, 0, 0, 0)));
      expect(range.endDate).toEqual(new Date(Date.UTC(2025, 0, 1, 0, 0, 0)));
    });
  });

  describe('getOverview', () => {
    const townId = new Types.ObjectId();
    const userTownId = new Types.ObjectId();

    beforeEach(() => {
      mockUserModel.countDocuments.mockReturnValue({ exec: jest.fn().mockResolvedValue(100) });
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([createMockUserDoc()]) });
      mockActivityModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
        }),
      });
      mockActivityModel.countDocuments.mockReturnValue({ exec: jest.fn().mockResolvedValue(0) });
      mockAttendanceModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([]) });
      mockBirthdayReminderService.getUpcomingBirthdays.mockResolvedValue({
        upcomingBirthdays: [],
        hasBirthdayToday: false,
        todayCelebrants: [],
      });
    });

    it('should return overview with all sections for AP', async () => {
      const result = await service.getOverview(
        { townId: townId.toString(), period: 'month' },
        UserRole.AP,
        userTownId.toString(),
      );

      expect(result).toHaveProperty('kpis');
      expect(result).toHaveProperty('attendanceTrend');
      expect(result).toHaveProperty('upcomingActivity');
      expect(result).toHaveProperty('demographics');
      expect(result).toHaveProperty('activityTypeDistribution');
      expect(result).toHaveProperty('upcomingBirthdays');
      expect(result).toHaveProperty('recentActivities');
      expect(result).toHaveProperty('operationalAlerts');
      expect(result).toHaveProperty('recentTransfers');
    });

    it('should scope to town for PC', async () => {
      await service.getOverview(
        { period: 'month' },
        UserRole.PC,
        userTownId.toString(),
      );

      expect(mockUserModel.countDocuments).toHaveBeenCalledWith(
        expect.objectContaining({ homeTownId: userTownId }),
      );
    });

    it('should compute attendance trend correctly', async () => {
      const activity1 = createMockActivityDoc({
        _id: new Types.ObjectId(),
        startDate: new Date(Date.now() - 2 * 86400000),
        endDate: new Date(Date.now() - 1 * 86400000),
      });
      const activity2 = createMockActivityDoc({
        _id: new Types.ObjectId(),
        startDate: new Date(Date.now() - 10 * 86400000),
        endDate: new Date(Date.now() - 9 * 86400000),
      });

      mockActivityModel.find
        .mockReturnValueOnce({
          populate: jest.fn().mockReturnValue({
            sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([activity1, activity2]) }),
          }),
        })
        .mockReturnValueOnce({
          populate: jest.fn().mockReturnValue({
            sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
          }),
        })
        .mockReturnValueOnce({
          populate: jest.fn().mockReturnValue({
            sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
          }),
        });

      mockAttendanceModel.find.mockReturnValue({
        exec: jest.fn().mockResolvedValue([
          { activityId: activity1._id, attendees: [{ status: 'PRESENT', attendeeType: 'MEMBER' }] },
          { activityId: activity2._id, attendees: [{ status: 'PRESENT', attendeeType: 'MEMBER' }] },
        ]),
      });

      const result = await service.getOverview(
        { period: 'month' },
        UserRole.AP,
      );

      expect(result.attendanceTrend).toHaveLength(2);
      expect(result.attendanceTrend[0].membersPresent).toBe(1);
    });

    it('should compute demographics correctly', async () => {
      mockUserModel.find.mockReturnValue({
        exec: jest.fn().mockResolvedValue([
          createMockUserDoc({ gender: 'MALE', dateOfBirth: '2000-01-01' }),
          createMockUserDoc({ gender: 'FEMALE', dateOfBirth: '2005-01-01' }),
          createMockUserDoc({ gender: 'MALE', dateOfBirth: '1995-01-01' }),
        ]),
      });

      const result = await service.getOverview({}, UserRole.AP);

      expect(result.demographics.maleCount).toBe(2);
      expect(result.demographics.femaleCount).toBe(1);
      expect(result.demographics.malePercentage).toBe(67);
      expect(result.demographics.femalePercentage).toBe(33);
    });

    it('should compute activity type distribution', async () => {
      mockActivityModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([
              createMockActivityDoc({ activityType: ActivityType.MONTHLY_MEETING }),
              createMockActivityDoc({ activityType: ActivityType.SERVICE }),
              createMockActivityDoc({ activityType: ActivityType.MONTHLY_MEETING }),
            ]),
          }),
        }),
      });

      const result = await service.getOverview({}, UserRole.AP);

      const monthlyMeeting = result.activityTypeDistribution.find(d => d.type === ActivityType.MONTHLY_MEETING);
      const serviceType = result.activityTypeDistribution.find(d => d.type === ActivityType.SERVICE);
      expect(monthlyMeeting?.count).toBe(2);
      expect(serviceType?.count).toBe(1);
    });
  });
});