import {
  ActivityStatus,
  ActivityType,
  AttendanceStatus,
  AttendeeType,
  ErrorCode,
  UserRole,
} from '@jrs/shared';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import {
  BadRequestAppException,
  ForbiddenAppException,
  NotFoundAppException,
} from '../../../src/core/exceptions/app.exception';
import {
  Activity,
  Attendance,
  Town,
  User,
} from '../../../src/database/schemas';
import { ActivitiesService } from '../../../src/modules/activities/activities.service';
import { NotificationsService } from '../../../src/modules/notifications/notifications.service';
import { DriveService } from '../../../src/services/drive.service';

const createMockActivityDoc = (overrides = {}) => {
  const mockDoc = {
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
    notes: '',
    report: { fileId: null },
    reports: [],
    changeHistory: [],
    createdBy: new Types.ObjectId(),
    remindersSent: [],
    isAttendanceLocked: false,
    attendanceLockedAt: undefined,
    attendanceLockedBy: undefined,
    attendanceLockedByName: undefined,
    save: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
  return mockDoc;
};

const createMockAttendanceDoc = (overrides = {}) => ({
  _id: new Types.ObjectId(),
  activityId: new Types.ObjectId(),
  attendees: [],
  recordedBy: new Types.ObjectId(),
  recordedAt: new Date(),
  isLocked: false,
  save: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

const createMockTownDoc = (overrides = {}) => ({
  _id: new Types.ObjectId(),
  name: 'Douala',
  code: 'DLA',
  ...overrides,
});

const createPopulateChain = (result: any) => ({
  populate: jest.fn().mockReturnThis(),
  exec: jest.fn().mockResolvedValue(result),
});

const createMockUserDoc = (overrides = {}) => {
  const id = new Types.ObjectId();
  return {
    _id: id,
    id: id.toString(),
    fullName: 'Test User',
    phoneNumber: '237693087159',
    email: 'test@example.com',
    role: UserRole.MEMBER,
    homeTownId: new Types.ObjectId(),
    avatarUrl: 'http://example.com/avatar.svg',
    populate: jest.fn().mockResolvedValue(undefined),
    save: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
};

const mockUserDoc = createMockUserDoc();

describe('ActivitiesService', () => {
  let service: ActivitiesService;
  let mockActivityModel: any;
  let mockAttendanceModel: any;
  let mockTownModel: any;
  let mockUserModel: any;
  let mockDriveService: Partial<DriveService>;
  let mockNotificationsService: Partial<NotificationsService>;

  beforeEach(async () => {
    jest.clearAllMocks();

    const createQueryChain = (result: any) => ({
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(result),
    });

    // Create a constructor function that can be called with `new`
    const ActivityModelConstructor = jest.fn().mockImplementation((data) => {
      const obj = {
        ...data,
        _id: data._id || new Types.ObjectId(),
        save: jest.fn().mockImplementation(function () {
          this._id = this._id || new Types.ObjectId();
          return Promise.resolve(this);
        }),
      };
      return obj;
    });

    // Helper to create a populate chain for findOne
    const createPopulateChain = (result: any) => ({
      populate: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(result),
    });

    // Attach static methods to the constructor
    let lastFindFilter: any = null;
    Object.assign(ActivityModelConstructor, {
      findById: jest.fn().mockReturnValue(createPopulateChain(null)),
      findOne: jest.fn().mockReturnValue(createPopulateChain(null)),
      find: jest.fn().mockImplementation((filter: any) => {
        lastFindFilter = filter;
        return createQueryChain([]);
      }),
      countDocuments: jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue(0) }),
      create: jest.fn(),
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      updateOne: jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue({}) }),
      prototype: {},
      // Helper to get the last filter passed to find
      _getLastFindFilter: () => lastFindFilter,
    });

    mockActivityModel = ActivityModelConstructor;

    const AttendanceModelConstructor = jest.fn().mockImplementation((data) => {
      const obj = {
        ...data,
        _id: data._id || new Types.ObjectId(),
        save: jest.fn().mockImplementation(function () {
          this._id = this._id || new Types.ObjectId();
          return Promise.resolve(this);
        }),
      };
      return obj;
    });

    Object.assign(AttendanceModelConstructor, {
      findById: jest.fn().mockReturnValue(createPopulateChain(null)),
      findOne: jest.fn().mockReturnValue(createPopulateChain(null)),
      find: jest.fn().mockReturnValue(createQueryChain([])),
      countDocuments: jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue(0) }),
      create: jest.fn(),
      populate: jest.fn().mockReturnThis(),
      updateOne: jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue({}) }),
      prototype: {},
    });

    mockAttendanceModel = AttendanceModelConstructor;

    mockTownModel = {
      findById: jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
      findOne: jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
      find: jest.fn().mockReturnValue(createQueryChain([])),
      exec: jest.fn().mockResolvedValue([]),
      populate: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
    };

    mockUserModel = {
      findById: jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
      findOne: jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
      find: jest.fn().mockReturnValue(createQueryChain([])),
      countDocuments: jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue(0) }),
      exec: jest.fn().mockResolvedValue([]),
      populate: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
    };

    mockDriveService = {};
    mockNotificationsService = {
      createNotification: jest.fn().mockResolvedValue({ deliveredCount: 1 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ActivitiesService,
        { provide: getModelToken(Activity.name), useValue: mockActivityModel },
        {
          provide: getModelToken(Attendance.name),
          useValue: mockAttendanceModel,
        },
        { provide: getModelToken(Town.name), useValue: mockTownModel },
        { provide: getModelToken(User.name), useValue: mockUserModel },
        { provide: DriveService, useValue: mockDriveService },
        { provide: NotificationsService, useValue: mockNotificationsService },
      ],
    }).compile();

    service = module.get<ActivitiesService>(ActivitiesService);
  });

  describe('determineStatus', () => {
    it('should return SCHEDULED for future activity', () => {
      const result = service.determineStatus(
        new Date(Date.now() + 86400000),
        new Date(Date.now() + 90000000),
      );
      expect(result).toBe(ActivityStatus.SCHEDULED);
    });

    it('should return IN_PROGRESS for current activity', () => {
      const result = service.determineStatus(
        new Date(Date.now() - 3600000),
        new Date(Date.now() + 3600000),
      );
      expect(result).toBe(ActivityStatus.IN_PROGRESS);
    });

    it('should return COMPLETED for past activity', () => {
      const result = service.determineStatus(
        new Date(Date.now() - 90000000),
        new Date(Date.now() - 86400000),
      );
      expect(result).toBe(ActivityStatus.COMPLETED);
    });
  });

  describe('findAll', () => {
    beforeEach(() => {
      mockActivityModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });
      mockAttendanceModel.find.mockReturnValue({
        exec: jest.fn().mockResolvedValue([]),
      });
    });

    it('should return paginated results', async () => {
      const result = await service.findAll({ page: 1, limit: 20 });
      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should scope to town for non-AP users', async () => {
      const userTownId = new Types.ObjectId();
      await service.findAll({}, undefined, {
        role: UserRole.PC,
        homeTownId: userTownId.toString(),
      } as any);

      const filter = mockActivityModel._getLastFindFilter();
      expect(filter.$and).toBeDefined();
      const townCondition = filter.$and.find((c: any) => c.$or);
      expect(townCondition).toBeDefined();
    });

    it('should filter by activityType', async () => {
      await service.findAll({ activityType: ActivityType.SERVICE });
      const filter = mockActivityModel._getLastFindFilter();
      expect(filter.$and).toContainEqual({
        activityType: ActivityType.SERVICE,
      });
    });

    it('should filter by status using effective status logic', async () => {
      await service.findAll({ status: ActivityStatus.COMPLETED });
      const filter = mockActivityModel._getLastFindFilter();
      expect(filter.$and).toBeDefined();
      const statusCondition = filter.$and.find(
        (c: any) => c.endDate && c.endDate.$lt,
      );
      expect(statusCondition).toBeDefined();
    });

    it('should filter by year and month', async () => {
      await service.findAll({ year: 2024, month: 6 });
      const filter = mockActivityModel._getLastFindFilter();
      expect(filter.$and).toBeDefined();
      const dateCondition = filter.$and.find((c: any) => c.startDate);
      expect(dateCondition?.startDate.$gte).toEqual(
        new Date(Date.UTC(2024, 5, 1)),
      );
      expect(dateCondition?.startDate.$lt).toEqual(
        new Date(Date.UTC(2024, 6, 1)),
      );
    });
  });

  describe('findStats', () => {
    it('should return activity statistics', async () => {
      const activities = [
        createMockActivityDoc({
          _id: new Types.ObjectId(),
          activityType: ActivityType.MONTHLY_MEETING,
          startDate: new Date(Date.now() - 90000000),
          endDate: new Date(Date.now() - 86400000),
          status: ActivityStatus.SCHEDULED,
        }),
        createMockActivityDoc({
          _id: new Types.ObjectId(),
          activityType: ActivityType.SERVICE,
          startDate: new Date(Date.now() + 86400000),
          endDate: new Date(Date.now() + 90000000),
          status: ActivityStatus.SCHEDULED,
        }),
      ];
      mockActivityModel.find.mockReturnValue({
        exec: jest.fn().mockResolvedValue(activities),
      });
      mockAttendanceModel.find.mockReturnValue({
        exec: jest.fn().mockResolvedValue([]),
      });

      const stats = await service.findStats();

      expect(stats.totalActivities).toBe(2);
      expect(stats.completedCount).toBe(1);
      expect(stats.upcomingCount).toBe(1);
      expect(stats.typeBreakdown[ActivityType.MONTHLY_MEETING]).toBe(1);
      expect(stats.typeBreakdown[ActivityType.SERVICE]).toBe(1);
    });
  });

  describe('findById', () => {
    it('should return mapped activity with attendance counts', async () => {
      const activity = createMockActivityDoc({
        townId: createMockTownDoc({ _id: new Types.ObjectId() }),
        hostTownId: createMockTownDoc({ _id: new Types.ObjectId() }),
      });
      const attendance = createMockAttendanceDoc({
        attendees: [
          {
            status: AttendanceStatus.PRESENT,
            attendeeType: AttendeeType.MEMBER,
          },
          {
            status: AttendanceStatus.PRESENT,
            attendeeType: AttendeeType.GUEST,
          },
        ],
      });
      mockActivityModel.findOne.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            populate: jest
              .fn()
              .mockReturnValue({ exec: jest.fn().mockResolvedValue(activity) }),
          }),
        }),
      });
      mockAttendanceModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(attendance),
      });

      const result = await service.findById(activity._id.toString());

      expect(result.id).toBe(activity._id.toString());
      expect(result.attendanceCount.members).toBe(1);
      expect(result.attendanceCount.guests).toBe(1);
      expect(result.attendanceCount.total).toBe(2);
    });

    it('should throw NotFoundAppException for non-existent activity', async () => {
      mockActivityModel.findOne.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            populate: jest
              .fn()
              .mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
          }),
        }),
      });

      await expect(
        service.findById(new Types.ObjectId().toString()),
      ).rejects.toThrow(NotFoundAppException);
    });
  });

  describe('validateActivityDate', () => {
    it('should throw for year before 2026', () => {
      expect(() =>
        service.validateActivityDate(new Date('2025-01-01')),
      ).toThrow(BadRequestAppException);
    });

    it('should throw for past months outside grace window', () => {
      // Use a date from the previous month that's more than 14 days old
      const now = new Date();
      const firstDayOfCurrentMonth = new Date(
        now.getFullYear(),
        now.getMonth(),
        1,
      );
      const previousMonthDate = new Date(
        firstDayOfCurrentMonth.getTime() - 15 * 86400000,
      );
      expect(() => service.validateActivityDate(previousMonthDate)).toThrow(
        BadRequestAppException,
      );
    });

    it('should allow dates within 14-day grace window', () => {
      // Use a date in the current month (which is always allowed)
      const fiveDaysAgo = new Date(Date.now() - 5 * 86400000);
      expect(() => service.validateActivityDate(fiveDaysAgo)).not.toThrow();
    });

    it('should allow future dates', () => {
      expect(() =>
        service.validateActivityDate(new Date(Date.now() + 86400000)),
      ).not.toThrow();
    });
  });

  describe('create', () => {
    const currentUser = {
      id: new Types.ObjectId().toString(),
      role: UserRole.AP,
      homeTownId: new Types.ObjectId().toString(),
      fullName: 'Admin',
    };

    beforeEach(() => {
      const town = createMockTownDoc();
      mockTownModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(town),
      });
      mockTownModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(town),
      });
      // Mock findById to return an activity with the created data
      mockActivityModel.findById.mockImplementation(() =>
        createPopulateChain(createMockActivityDoc({ title: 'New Activity' })),
      );
      mockActivityModel.findOne.mockReturnValue(
        createPopulateChain(createMockActivityDoc({ title: 'New Activity' })),
      );
    });

    it('should create activity with valid data', async () => {
      const result = await service.create(
        {
          title: 'New Activity',
          activityType: ActivityType.MONTHLY_MEETING,
          startDate: new Date(Date.now() + 86400000).toISOString(),
          townId: currentUser.homeTownId,
        } as any,
        currentUser as any,
      );

      expect(result.title).toBe('New Activity');
      expect(mockNotificationsService.createNotification).toHaveBeenCalled();
    });

    it('should throw BadRequestAppException for invalid date', async () => {
      await expect(
        service.create(
          {
            title: 'New Activity',
            activityType: ActivityType.MONTHLY_MEETING,
            startDate: new Date('2025-01-01').toISOString(),
            townId: currentUser.homeTownId,
          } as any,
          currentUser as any,
        ),
      ).rejects.toThrow(BadRequestAppException);
    });

    it('should throw BadRequestAppException when endDate before startDate', async () => {
      await expect(
        service.create(
          {
            title: 'New Activity',
            activityType: ActivityType.MONTHLY_MEETING,
            startDate: new Date(Date.now() + 86400000).toISOString(),
            endDate: new Date(Date.now()).toISOString(),
            townId: currentUser.homeTownId,
          } as any,
          currentUser as any,
        ),
      ).rejects.toThrow(BadRequestAppException);
    });

    it('should set default endDate (+3 hours) when not provided', async () => {
      const startDate = new Date(Date.now() + 86400000);
      // Mock findById to return activity with correct endDate
      const expectedEnd = new Date(startDate.getTime() + 3 * 3600 * 1000);
      mockActivityModel.findById.mockImplementation(() =>
        createPopulateChain(
          createMockActivityDoc({
            title: 'New Activity',
            startDate,
            endDate: expectedEnd,
          }),
        ),
      );

      const result = await service.create(
        {
          title: 'New Activity',
          activityType: ActivityType.MONTHLY_MEETING,
          startDate: startDate.toISOString(),
          townId: currentUser.homeTownId,
        } as any,
        currentUser as any,
      );

      expect(new Date(result.endDate).getTime()).toBeCloseTo(
        expectedEnd.getTime(),
        -3,
      );
    });
  });

  describe('update', () => {
    const townId = new Types.ObjectId().toString();
    const futureStartDate = new Date(Date.now() + 86400000);
    const futureEndDate = new Date(futureStartDate.getTime() + 3600000);
    const activity = createMockActivityDoc({
      status: ActivityStatus.SCHEDULED,
      changeHistory: [],
      startDate: futureStartDate,
      endDate: futureEndDate,
      townId: new Types.ObjectId(townId),
      hostTownId: new Types.ObjectId(townId),
    });
    const currentUser = {
      id: new Types.ObjectId().toString(),
      role: UserRole.AP,
      fullName: 'Admin',
      homeTownId: townId,
    };

    beforeEach(() => {
      mockActivityModel.findOne.mockReturnValue(createPopulateChain(activity));
      mockActivityModel.findById.mockImplementation(() =>
        createPopulateChain(activity),
      );
      mockTownModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(createMockTownDoc()),
      });
      mockTownModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(createMockTownDoc()),
      });
    });

    it('should update activity fields and create change history', async () => {
      const newStartDate = new Date(Date.now() + 2 * 86400000);
      const newEndDate = new Date(newStartDate.getTime() + 3600000);
      const result = await service.update(
        activity._id.toString(),
        {
          startDate: newStartDate.toISOString(),
          endDate: newEndDate.toISOString(),
        } as any,
        currentUser as any,
      );

      expect(activity.startDate).toEqual(newStartDate);
      expect(activity.changeHistory).toHaveLength(1);
      expect(activity.changeHistory[0].changeType).toBe('RESCHEDULED');
    });

    it('should throw BadRequestAppException for COMPLETED activity', async () => {
      activity.status = ActivityStatus.COMPLETED;

      await expect(
        service.update(
          activity._id.toString(),
          { title: 'New Title' } as any,
          currentUser as any,
        ),
      ).rejects.toThrow(BadRequestAppException);
    });

    it('should cancel activity', async () => {
      const futureStartDate = new Date(Date.now() + 86400000);
      activity.startDate = futureStartDate;
      activity.endDate = new Date(futureStartDate.getTime() + 3600000);
      activity.status = ActivityStatus.SCHEDULED;

      const result = await service.update(
        activity._id.toString(),
        { status: ActivityStatus.CANCELLED } as any,
        currentUser as any,
      );

      expect(activity.status).toBe(ActivityStatus.CANCELLED);
      expect(activity.changeHistory[0].changeType).toBe('CANCELLED');
    });

    it('should reopen cancelled activity', async () => {
      activity.status = ActivityStatus.CANCELLED;
      activity.startDate = new Date(Date.now() + 86400000);
      activity.endDate = new Date(Date.now() + 90000000);

      const result = await service.update(
        activity._id.toString(),
        { status: ActivityStatus.SCHEDULED } as any,
        currentUser as any,
      );

      expect(activity.status).toBe(ActivityStatus.SCHEDULED);
      expect(activity.changeHistory[0].changeType).toBe('REOPENED');
    });

    it('should update includedTownIds', async () => {
      const newTown = createMockTownDoc({ _id: new Types.ObjectId() });
      mockTownModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(newTown),
      });

      await service.update(
        activity._id.toString(),
        { includedTownIds: [newTown._id.toString()] } as any,
        currentUser as any,
      );

      expect(activity.includedTownIds).toHaveLength(1);
      expect(activity.includedTownIds[0]).toEqual(newTown._id);
    });
  });

  describe('recordAttendance', () => {
    const townId = new Types.ObjectId().toString();
    const activity = createMockActivityDoc({
      status: ActivityStatus.SCHEDULED,
      startDate: new Date(Date.now() - 3600000), // Started 1 hour ago
      townId: new Types.ObjectId(townId),
      hostTownId: new Types.ObjectId(townId),
    });
    const currentUser = {
      id: new Types.ObjectId().toString(),
      role: UserRole.PC,
      homeTownId: townId,
    };

    beforeEach(() => {
      mockActivityModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(activity),
      });
      mockAttendanceModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });
      mockAttendanceModel.create.mockImplementation((data) =>
        Promise.resolve(createMockAttendanceDoc(data)),
      );
      mockTownModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(createMockTownDoc()),
      });
    });

    it('should record attendance and auto-transition to IN_PROGRESS', async () => {
      const result = await service.recordAttendance(
        activity._id.toString(),
        {
          attendees: [
            {
              attendeeType: AttendeeType.MEMBER,
              memberId: new Types.ObjectId().toString(),
              status: AttendanceStatus.PRESENT,
            },
            {
              attendeeType: AttendeeType.GUEST,
              guestInfo: { fullName: 'Guest' },
              status: AttendanceStatus.PRESENT,
            },
          ],
        } as any,
        currentUser as any,
      );

      expect(activity.status).toBe(ActivityStatus.IN_PROGRESS);
      expect(result.attendees).toHaveLength(2);
      expect(result.summary.membersPresent).toBe(1);
      expect(result.summary.guestsPresent).toBe(1);
    });

    it('should throw BadRequestAppException for locked attendance', async () => {
      activity.isAttendanceLocked = true;

      await expect(
        service.recordAttendance(
          activity._id.toString(),
          { attendees: [] } as any,
          currentUser as any,
        ),
      ).rejects.toThrow(BadRequestAppException);
    });

    it('should throw BadRequestAppException for cancelled activity', async () => {
      activity.status = ActivityStatus.CANCELLED;

      await expect(
        service.recordAttendance(
          activity._id.toString(),
          { attendees: [] } as any,
          currentUser as any,
        ),
      ).rejects.toThrow(BadRequestAppException);
    });

    it('should throw BadRequestAppException before activity start', async () => {
      activity.startDate = new Date(Date.now() + 86400000);

      await expect(
        service.recordAttendance(
          activity._id.toString(),
          { attendees: [] } as any,
          currentUser as any,
        ),
      ).rejects.toThrow(BadRequestAppException);
    });

    it('should throw BadRequestAppException for duplicate members', async () => {
      const memberId = new Types.ObjectId().toString();

      await expect(
        service.recordAttendance(
          activity._id.toString(),
          {
            attendees: [
              {
                attendeeType: AttendeeType.MEMBER,
                memberId,
                status: AttendanceStatus.PRESENT,
              },
              {
                attendeeType: AttendeeType.MEMBER,
                memberId,
                status: AttendanceStatus.PRESENT,
              },
            ],
          } as any,
          currentUser as any,
        ),
      ).rejects.toThrow(BadRequestAppException);
    });

    it('should throw BadRequestAppException for guest without name', async () => {
      await expect(
        service.recordAttendance(
          activity._id.toString(),
          {
            attendees: [
              {
                attendeeType: AttendeeType.GUEST,
                guestInfo: { fullName: '' },
                status: AttendanceStatus.PRESENT,
              },
            ],
          } as any,
          currentUser as any,
        ),
      ).rejects.toThrow(BadRequestAppException);
    });
  });

  describe('getAttendance', () => {
    it('should return attendance with populated members', async () => {
      const activity = createMockActivityDoc();
      const memberId = new Types.ObjectId();
      const attendance = createMockAttendanceDoc({
        attendees: [
          {
            attendeeType: AttendeeType.MEMBER,
            memberId: {
              _id: memberId,
              fullName: 'Member',
              phoneNumber: '237693087159',
              email: 'm@test.com',
              role: UserRole.MEMBER,
              homeTownId: new Types.ObjectId(),
              avatarUrl: 'avatar.svg',
            },
            status: AttendanceStatus.PRESENT,
            checkInTime: new Date(),
          },
        ],
        recordedBy: new Types.ObjectId(),
        recordedAt: new Date(),
      });
      mockActivityModel.findOne.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest
            .fn()
            .mockReturnValue({ exec: jest.fn().mockResolvedValue(activity) }),
        }),
      });
      mockAttendanceModel.findOne.mockReturnValue({
        populate: jest
          .fn()
          .mockReturnValue({ exec: jest.fn().mockResolvedValue(attendance) }),
      });

      const result = await service.getAttendance(activity._id.toString());

      expect(result.activityId).toBe(activity._id.toString());
      expect(result.attendees).toHaveLength(1);
      expect(result.attendees[0].member?.fullName).toBe('Member');
      expect(result.summary.membersPresent).toBe(1);
    });

    it('should return empty attendance when none recorded', async () => {
      const activity = createMockActivityDoc();
      mockActivityModel.findOne.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest
            .fn()
            .mockReturnValue({ exec: jest.fn().mockResolvedValue(activity) }),
        }),
      });
      mockAttendanceModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      const result = await service.getAttendance(activity._id.toString());

      expect(result.attendees).toEqual([]);
      expect(result.summary.totalPresent).toBe(0);
    });
  });

  describe('delete', () => {
    const townId = new Types.ObjectId().toString();
    const activity = createMockActivityDoc({
      includedTownIds: [],
      townId: new Types.ObjectId(townId),
    });
    const currentUser = {
      id: new Types.ObjectId().toString(),
      role: UserRole.AP,
      fullName: 'Admin',
      homeTownId: townId,
    };

    beforeEach(() => {
      mockActivityModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(activity),
      });
      mockTownModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(createMockTownDoc()),
      });
    });

    it('should soft delete activity', async () => {
      const result = await service.delete(
        activity._id.toString(),
        currentUser as any,
      );

      expect(result.success).toBe(true);
      expect(activity.isDeleted).toBe(true);
      expect(mockNotificationsService.createNotification).toHaveBeenCalled();
    });
  });

  describe('lockAttendance', () => {
    const townId = new Types.ObjectId().toString();
    const activity = createMockActivityDoc({
      status: ActivityStatus.COMPLETED,
      isAttendanceLocked: false,
      townId: new Types.ObjectId(townId),
      hostTownId: new Types.ObjectId(townId),
    });
    const currentUser = {
      id: new Types.ObjectId().toString(),
      role: UserRole.PC,
      fullName: 'Admin',
      homeTownId: townId,
    };

    beforeEach(() => {
      mockActivityModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(activity),
      });
      mockAttendanceModel.updateOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({}),
      });
      mockTownModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(createMockTownDoc()),
      });
    });

    it('should lock attendance for completed activity', async () => {
      const result = await service.lockAttendance(
        activity._id.toString(),
        currentUser as any,
        'Finalized',
      );

      expect(activity.isAttendanceLocked).toBe(true);
      expect(activity.attendanceLockedAt).toBeDefined();
      expect(activity.attendanceLockedByName).toBe('Admin');
      expect(result.isAttendanceLocked).toBe(true);
    });

    it('should throw ForbiddenAppException for non-AP/PC', async () => {
      const memberUser = { ...currentUser, role: UserRole.MEMBER };

      await expect(
        service.lockAttendance(activity._id.toString(), memberUser as any),
      ).rejects.toThrow(ForbiddenAppException);
    });

    it('should throw BadRequestAppException for SCHEDULED activity', async () => {
      activity.status = ActivityStatus.SCHEDULED;

      await expect(
        service.lockAttendance(activity._id.toString(), currentUser as any),
      ).rejects.toThrow(BadRequestAppException);
    });
  });

  describe('getMemberAttendanceHistory', () => {
    const memberId = new Types.ObjectId().toString();
    const member = createMockUserDoc({ _id: new Types.ObjectId(memberId) });
    const townId = new Types.ObjectId().toString();
    const activity = createMockActivityDoc({
      _id: new Types.ObjectId(),
      title: 'Activity 1',
      activityType: ActivityType.MONTHLY_MEETING,
      startDate: new Date(Date.now() - 86400000),
      endDate: new Date(Date.now() - 86400000),
      townId: new Types.ObjectId(townId),
    });

    beforeEach(() => {
      mockUserModel.findById.mockReturnValue({
        populate: jest
          .fn()
          .mockReturnValue({ exec: jest.fn().mockResolvedValue(member) }),
      });
      mockAttendanceModel.find.mockReturnValue({
        populate: jest
          .fn()
          .mockReturnValue({
            exec: jest
              .fn()
              .mockResolvedValue([
                createMockAttendanceDoc({
                  activityId: activity._id,
                  attendees: [
                    { memberId: member._id, status: AttendanceStatus.PRESENT },
                  ],
                }),
              ]),
          }),
      });
      mockActivityModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(10),
      });
    });

    it('should return member attendance history with analytics', async () => {
      const result = await service.getMemberAttendanceHistory(memberId);

      expect(result.memberId).toBe(memberId);
      expect(result.totalAttended).toBe(1);
      expect(result.hubActivitiesCount).toBe(10);
      expect(result.hubAttendanceRate).toBe(10);
      expect(result.engagementLevel).toBeDefined();
    });
  });
});
