import { BirthdayReminderService } from '../../../src/modules/users/birthday-reminder.service';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { User } from '../../../src/database/schemas';
import { NotificationsService } from '../../../src/modules/notifications/notifications.service';
import { Types } from 'mongoose';
import { UserRole } from '@jrs/shared';
import { IUpcomingBirthday } from '@jrs/shared';

const createMockUserDoc = (overrides = {}) => {
  const id = new Types.ObjectId();
  return {
    _id: id,
    id: id.toString(),
    fullName: 'Test User',
    phoneNumber: '237693087159',
    email: 'test@example.com',
    avatarUrl: 'http://example.com/avatar.svg',
    dateOfBirth: '2000-06-15',
    homeTownId: new Types.ObjectId(),
    role: UserRole.MEMBER,
    account: { isAccessRevoked: false, hasAppAccess: true },
    ...overrides,
  };
};

const mockUserDoc = createMockUserDoc();

describe('BirthdayReminderService', () => {
  let service: BirthdayReminderService;
  let mockUserModel: any;
  let mockNotificationsService: Partial<NotificationsService>;

  beforeEach(async () => {
    jest.clearAllMocks();

    mockUserModel = {
      findById: jest.fn().mockReturnThis(),
      findOne: jest.fn().mockReturnThis(),
      find: jest.fn().mockReturnThis(),
      countDocuments: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([]),
      populate: jest.fn().mockReturnThis(),
    };

    mockNotificationsService = {
      createNotification: jest.fn().mockResolvedValue({ deliveredCount: 1 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BirthdayReminderService,
        { provide: getModelToken(User.name), useValue: mockUserModel },
        { provide: NotificationsService, useValue: mockNotificationsService },
      ],
    }).compile();

    service = module.get<BirthdayReminderService>(BirthdayReminderService);
  });

  describe('parseDateOfBirth', () => {
    it('should parse YYYY-MM-DD format', () => {
      const result = (service as any).parseDateOfBirth('2000-06-15');
      expect(result).toEqual({ birthYear: 2000, birthMonth: 6, birthDay: 15 });
    });

    it('should parse YYYY/MM/DD format', () => {
      const result = (service as any).parseDateOfBirth('2000/06/15');
      expect(result).toEqual({ birthYear: 2000, birthMonth: 6, birthDay: 15 });
    });

    it('should parse ISO date string', () => {
      const result = (service as any).parseDateOfBirth('2000-06-15T00:00:00.000Z');
      expect(result).toEqual({ birthYear: 2000, birthMonth: 6, birthDay: 15 });
    });

    it('should return null for invalid format', () => {
      const result = (service as any).parseDateOfBirth('invalid');
      expect(result).toBeNull();
    });

    it('should return null for empty string', () => {
      const result = (service as any).parseDateOfBirth('');
      expect(result).toBeNull();
    });

    it('should return null for invalid month/day', () => {
      const result = (service as any).parseDateOfBirth('2000-13-45');
      expect(result).toBeNull();
    });
  });

  describe('processBirthdayReminders', () => {
    beforeEach(() => {
      mockNotificationsService.createNotification.mockResolvedValue({ deliveredCount: 1 });
    });

    it('should send day-of birthday notifications', async () => {
      const today = new Date();
      const user = createMockUserDoc({
        dateOfBirth: `${today.getFullYear() - 20}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`,
        homeTownId: { _id: new Types.ObjectId(), name: 'Douala' },
      });
      mockUserModel.find.mockReturnValue({ populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([user]) }) });

      const result = await service.processBirthdayReminders(today);

      expect(result.remindersToday).toBe(1);
      expect(result.reminders7d).toBe(0);
      expect(mockNotificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'MEMBER_BIRTHDAY_TODAY',
          level: 'INFO',
        }),
      );
    });

    it('should send 7-day advance notifications', async () => {
      const in7Days = new Date(Date.now() + 7 * 86400000);
      const user = createMockUserDoc({
        dateOfBirth: `${in7Days.getFullYear() - 20}-${String(in7Days.getMonth() + 1).padStart(2, '0')}-${String(in7Days.getDate()).padStart(2, '0')}`,
        homeTownId: { _id: new Types.ObjectId(), name: 'Douala' },
      });
      mockUserModel.find.mockReturnValue({ populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([user]) }) });

      const result = await service.processBirthdayReminders(new Date());

      expect(result.reminders7d).toBe(1);
      expect(result.remindersToday).toBe(0);
      expect(mockNotificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'MEMBER_BIRTHDAY_UPCOMING_7D',
        }),
      );
    });

    it('should skip users without dateOfBirth', async () => {
      const user = createMockUserDoc({ dateOfBirth: undefined });
      mockUserModel.find.mockReturnValue({ populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([user]) }) });

      const result = await service.processBirthdayReminders(new Date());

      expect(result.remindersToday).toBe(0);
      expect(result.reminders7d).toBe(0);
    });

    it('should skip users with revoked access', async () => {
      const user = createMockUserDoc({ account: { isAccessRevoked: true } });
      mockUserModel.find.mockReturnValue({ populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([user]) }) });

      const result = await service.processBirthdayReminders(new Date());

      expect(result.remindersToday).toBe(0);
    });

    it('should handle notification errors gracefully', async () => {
      const today = new Date();
      const user = createMockUserDoc({
        dateOfBirth: `${today.getFullYear() - 20}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`,
        homeTownId: { _id: new Types.ObjectId(), name: 'Douala' },
      });
      mockUserModel.find.mockReturnValue({ populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([user]) }) });
      mockNotificationsService.createNotification.mockRejectedValueOnce(new Error('Notification failed'));

      const result = await service.processBirthdayReminders(today);

      expect(result.remindersToday).toBe(0); // Failed notification doesn't count
    });
  });

  describe('getUpcomingBirthdays', () => {
    it('should return upcoming birthdays for current month', async () => {
      const today = new Date();
      const user = createMockUserDoc({
        dateOfBirth: '2000-06-15',
        homeTownId: { _id: new Types.ObjectId(), name: 'Douala' },
      });
      mockUserModel.find.mockReturnValue({ populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([user]) }) });

      const result = await service.getUpcomingBirthdays(undefined, today.getMonth() + 1, today);

      expect(result.upcomingBirthdays).toHaveLength(1);
      expect(result.upcomingBirthdays[0].fullName).toBe('Test User');
      expect(result.upcomingBirthdays[0].birthMonth).toBe(6);
      expect(result.upcomingBirthdays[0].birthDay).toBe(15);
      expect(result.upcomingBirthdays[0].ageTurning).toBe(today.getFullYear() - 2000);
    });

    it('should mark today birthdays correctly', async () => {
      const today = new Date();
      const user = createMockUserDoc({
        dateOfBirth: `2000-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`,
        homeTownId: { _id: new Types.ObjectId(), name: 'Douala' },
      });
      mockUserModel.find.mockReturnValue({ populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([user]) }) });

      const result = await service.getUpcomingBirthdays(undefined, today.getMonth() + 1, today);

      expect(result.hasBirthdayToday).toBe(true);
      expect(result.todayCelebrants).toHaveLength(1);
      expect(result.todayCelebrants[0].isToday).toBe(true);
      expect(result.todayCelebrants[0].daysUntil).toBe(0);
    });

    it('should filter by town when provided', async () => {
      const townId = new Types.ObjectId();
      const user = createMockUserDoc({ dateOfBirth: '2000-06-15', homeTownId: townId });
      mockUserModel.find.mockReturnValue({ populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([user]) }) });

      await service.getUpcomingBirthdays(townId, 6, new Date());

      expect(mockUserModel.find).toHaveBeenCalledWith(
        expect.objectContaining({ homeTownId: townId }),
      );
    });

    it('should sort birthdays: today first, then upcoming, then past', async () => {
      const today = new Date();
      const users = [
        createMockUserDoc({ dateOfBirth: `2000-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate() + 5).padStart(2, '0')}` }), // Future
        createMockUserDoc({ dateOfBirth: `2000-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}` }), // Today
        createMockUserDoc({ dateOfBirth: `2000-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate() - 2).padStart(2, '0')}` }), // Past
      ];
      mockUserModel.find.mockReturnValue({ populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(users) }) });

      const result = await service.getUpcomingBirthdays(undefined, today.getMonth() + 1, today);

      expect(result.upcomingBirthdays[0].isToday).toBe(true);
      expect(result.upcomingBirthdays[1].daysUntil).toBe(5);
      expect(result.upcomingBirthdays[2].daysUntil).toBe(-2);
    });

    it('should return empty for months with no birthdays', async () => {
      mockUserModel.find.mockReturnValue({ populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }) });

      const result = await service.getUpcomingBirthdays(undefined, 1, new Date());

      expect(result.upcomingBirthdays).toEqual([]);
      expect(result.hasBirthdayToday).toBe(false);
      expect(result.todayCelebrants).toEqual([]);
    });

    it('should include phoneNumber and homeTownName in result', async () => {
      const user = createMockUserDoc({
        dateOfBirth: '2000-06-15',
        phoneNumber: '237693087159',
        homeTownId: { _id: new Types.ObjectId(), name: 'Douala' },
      });
      mockUserModel.find.mockReturnValue({ populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([user]) }) });

      const result = await service.getUpcomingBirthdays(undefined, 6, new Date());

      expect(result.upcomingBirthdays[0].phoneNumber).toBe('237693087159');
      expect(result.upcomingBirthdays[0].homeTownName).toBe('Douala');
    });
  });
});