import { ActivityReminderService } from '../../../src/modules/activities/activity-reminder.service';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Activity, ActivityReminderTemplate, Town, User } from '../../../src/database/schemas';
import { WhatsAppService } from '../../../src/services/whatsapp.service';
import { NotificationsService } from '../../../src/modules/notifications/notifications.service';
import { ConfigService } from '@nestjs/config';
import { TemplateLoaderUtil } from '../../../src/core/utils/template-loader.util';
import { Types } from 'mongoose';
import { UserRole, ActivityType, ActivityStatus } from '@jrs/shared';

jest.mock('../../../src/core/utils/template-loader.util');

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
  remindersSent: [],
  notes: '',
  report: { fileId: null },
  reports: [],
  updateOne: jest.fn().mockResolvedValue({}),
  ...overrides,
});

const createMockTemplateDoc = (overrides = {}) => ({
  _id: new Types.ObjectId(),
  activityType: ActivityType.MONTHLY_MEETING,
  items: [{ id: '1', labelFr: 'Item 1', labelEn: 'Item 1', isRequired: true }],
  customInstructionsFr: 'Instructions FR',
  customInstructionsEn: 'Instructions EN',
  updatedAt: new Date(),
  ...overrides,
});

const createMockTownDoc = (overrides = {}) => ({
  _id: new Types.ObjectId(),
  name: 'Douala',
  code: 'DLA',
  ...overrides,
});

const createMockUserDoc = (overrides = {}) => {
  const id = new Types.ObjectId();
  return {
    _id: id,
    id: id.toString(),
    fullName: 'Test User',
    phoneNumber: '237693087159',
    email: 'test@example.com',
    role: UserRole.PC,
    isActivePC: true,
    homeTownId: new Types.ObjectId(),
    preferredLanguage: 'fr',
    ...overrides,
  };
};

const mockUserDoc = createMockUserDoc();

describe('ActivityReminderService', () => {
  let service: ActivityReminderService;
  let mockActivityModel: any;
  let mockTemplateModel: any;
  let mockTownModel: any;
  let mockUserModel: any;
  let mockConfigService: Partial<ConfigService>;
  let mockWhatsAppService: Partial<WhatsAppService>;
  let mockNotificationsService: Partial<NotificationsService>;

  beforeEach(async () => {
    jest.clearAllMocks();

    mockActivityModel = {
      findById: jest.fn().mockReturnThis(),
      findOne: jest.fn().mockReturnThis(),
      find: jest.fn().mockReturnThis(),
      countDocuments: jest.fn().mockReturnThis(),
      create: jest.fn(),
      exists: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([]),
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      updateOne: jest.fn().mockResolvedValue({}),
    };

    mockTemplateModel = {
      findById: jest.fn().mockReturnThis(),
      findOne: jest.fn().mockReturnThis(),
      find: jest.fn().mockReturnThis(),
      create: jest.fn(),
      findOneAndUpdate: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([]),
      lean: jest.fn().mockReturnThis(),
    };

    mockTownModel = {
      findById: jest.fn().mockReturnThis(),
      findOne: jest.fn().mockReturnThis(),
      find: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([]),
    };

    mockUserModel = {
      findById: jest.fn().mockReturnThis(),
      findOne: jest.fn().mockReturnThis(),
      find: jest.fn().mockReturnThis(),
      countDocuments: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([]),
      populate: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
    };

    mockConfigService = {
      get: jest.fn().mockImplementation((key: string) => {
        if (key === 'APP_FRONTEND_URL') return 'https://lrc-jrs.org';
        return undefined;
      }),
    };

    mockWhatsAppService = {
      sendTextMessage: jest.fn().mockResolvedValue(true),
    };

    mockNotificationsService = {
      createNotification: jest.fn().mockResolvedValue({ deliveredCount: 1 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ActivityReminderService,
        { provide: getModelToken(Activity.name), useValue: mockActivityModel },
        { provide: getModelToken(ActivityReminderTemplate.name), useValue: mockTemplateModel },
        { provide: getModelToken(Town.name), useValue: mockTownModel },
        { provide: getModelToken(User.name), useValue: mockUserModel },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: WhatsAppService, useValue: mockWhatsAppService },
        { provide: NotificationsService, useValue: mockNotificationsService },
      ],
    }).compile();

    service = module.get<ActivityReminderService>(ActivityReminderService);
  });

  describe('seedDefaultTemplates', () => {
    it('should create templates for all activity types when not exist', async () => {
      mockTemplateModel.exists.mockReturnValue({ exec: jest.fn().mockResolvedValue(false) });
      mockTemplateModel.create.mockResolvedValue({});

      await service.seedDefaultTemplates();

      expect(mockTemplateModel.create).toHaveBeenCalledTimes(8); // 8 activity types
    });

    it('should not create templates that already exist', async () => {
      mockTemplateModel.exists.mockReturnValue({ exec: jest.fn().mockResolvedValue(true) });

      await service.seedDefaultTemplates();

      expect(mockTemplateModel.create).not.toHaveBeenCalled();
    });
  });

  describe('getTemplates', () => {
    it('should return all templates', async () => {
      const templates = [createMockTemplateDoc(), createMockTemplateDoc({ activityType: ActivityType.SERVICE })];
      mockTemplateModel.find.mockReturnValue({ lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(templates) }) });

      const result = await service.getTemplates();

      expect(result).toHaveLength(2);
      expect(result[0].activityType).toBe(ActivityType.MONTHLY_MEETING);
      expect(result[0].items).toHaveLength(1);
    });
  });

  describe('getTemplateByType', () => {
    it('should return template for type', async () => {
      const template = createMockTemplateDoc();
      mockTemplateModel.findOne.mockReturnValue({ lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(template) }) });

      const result = await service.getTemplateByType(ActivityType.MONTHLY_MEETING);

      expect(result?.activityType).toBe(ActivityType.MONTHLY_MEETING);
    });

    it('should return null for non-existent type', async () => {
      mockTemplateModel.findOne.mockReturnValue({ lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }) });

      const result = await service.getTemplateByType(ActivityType.MONTHLY_MEETING);
      expect(result).toBeNull();
    });
  });

  describe('updateTemplate', () => {
    it('should upsert template and notify', async () => {
      const updated = createMockTemplateDoc({ items: [{ id: '1', labelFr: 'Updated', labelEn: 'Updated', isRequired: true }] });
      mockTemplateModel.findOneAndUpdate.mockReturnValue({ lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(updated) }) });

      const result = await service.updateTemplate(ActivityType.MONTHLY_MEETING, {
        items: updated.items,
        customInstructionsFr: 'New FR',
        customInstructionsEn: 'New EN',
      });

      expect(result.items[0].labelFr).toBe('Updated');
      expect(mockNotificationsService.createNotification).toHaveBeenCalled();
    });
  });

  describe('processDailyMilestones', () => {
    beforeEach(() => {
      mockActivityModel.updateOne.mockResolvedValue({});
    });

    it('should send 14-day reminders', async () => {
      const activity = createMockActivityDoc({
        startDate: new Date(Date.now() + 14 * 86400000),
        remindersSent: [],
        hostTownId: new Types.ObjectId(),
      });
      mockActivityModel.find
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue([activity]) }) // 14-day
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue([]) }) // 7-day
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue([]) }); // report warning

      const town = createMockTownDoc();
      mockTownModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([createMockUserDoc()]) });
      mockTemplateModel.findOne.mockReturnValue({ lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(createMockTemplateDoc()) }) });
      TemplateLoaderUtil.render.mockReturnValue('Rendered message');

      const result = await service.processDailyMilestones();

      expect(result.reminders14d).toBe(1);
      expect(mockWhatsAppService.sendTextMessage).toHaveBeenCalled();
      expect(mockNotificationsService.createNotification).toHaveBeenCalled();
    });

    it('should send 7-day reminders', async () => {
      const activity = createMockActivityDoc({
        startDate: new Date(Date.now() + 7 * 86400000),
        remindersSent: [],
        hostTownId: new Types.ObjectId(),
      });
      mockActivityModel.find
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue([]) }) // 14-day
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue([activity]) }) // 7-day
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue([]) }); // report warning

      const town = createMockTownDoc();
      mockTownModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([createMockUserDoc()]) });
      mockTemplateModel.findOne.mockReturnValue({ lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(createMockTemplateDoc()) }) });
      TemplateLoaderUtil.render.mockReturnValue('Rendered message');

      const result = await service.processDailyMilestones();

      expect(result.reminders7d).toBe(1);
    });

    it('should send report upload warnings', async () => {
      const activity = createMockActivityDoc({
        endDate: new Date(Date.now() - 2 * 86400000),
        remindersSent: [],
        hostTownId: new Types.ObjectId(),
      });
      mockActivityModel.find
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue([]) }) // 14-day
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue([]) }) // 7-day
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue([activity]) }); // report warning

      const town = createMockTownDoc();
      mockTownModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([createMockUserDoc()]) });
      TemplateLoaderUtil.render.mockReturnValue('Rendered warning');

      const result = await service.processDailyMilestones();

      expect(result.reportWarnings).toBe(1);
    });

    it('should skip activities that already have reminders sent', async () => {
      const activity = createMockActivityDoc({
        startDate: new Date(Date.now() + 14 * 86400000),
        remindersSent: ['2_WEEKS'],
        hostTownId: new Types.ObjectId(),
      });
      mockActivityModel.find
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue([activity]) })
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue([]) })
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue([]) });

      const result = await service.processDailyMilestones();

      expect(result.reminders14d).toBe(0);
    });
  });

  describe('processMonthlyDigest', () => {
    beforeEach(() => {
      mockTownModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([createMockTownDoc()]) });
      mockActivityModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([createMockActivityDoc()]) }),
      });
    });

    it('should send digest for towns with PCs', async () => {
      const town = createMockTownDoc();
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([createMockUserDoc()]) });
      TemplateLoaderUtil.render.mockReturnValue('Digest message');

      const result = await service.processMonthlyDigest();

      expect(result.townsProcessed).toBe(1);
      expect(mockNotificationsService.createNotification).toHaveBeenCalled();
      expect(mockWhatsAppService.sendTextMessage).toHaveBeenCalled();
    });

    it('should skip towns without PCs', async () => {
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([]) });

      const result = await service.processMonthlyDigest();

      expect(result.townsProcessed).toBe(0);
    });

    it('should group activities by town', async () => {
      const town1 = createMockTownDoc({ _id: new Types.ObjectId() });
      const town2 = createMockTownDoc({ _id: new Types.ObjectId() });
      const activity1 = createMockActivityDoc({ hostTownId: town1._id, includedTownIds: [] });
      const activity2 = createMockActivityDoc({ hostTownId: town2._id, includedTownIds: [] });
      mockTownModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([town1, town2]) });
      mockActivityModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([activity1, activity2]) }),
      });
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([createMockUserDoc()]) });
      TemplateLoaderUtil.render.mockReturnValue('Digest message');

      const result = await service.processMonthlyDigest();

      expect(result.townsProcessed).toBe(2);
    });
  });

  describe('sendActivityMilestoneReminder', () => {
    const activity = createMockActivityDoc({
      hostTownId: new Types.ObjectId(),
      townId: new Types.ObjectId(),
      includedTownIds: [],
    });

    beforeEach(() => {
      const town = createMockTownDoc();
      mockTownModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([createMockUserDoc()]) });
      mockTemplateModel.findOne.mockReturnValue({ lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(createMockTemplateDoc()) }) });
      TemplateLoaderUtil.render.mockReturnValue('Reminder message');
    });

    it('should send in-app and WhatsApp for 2_WEEKS milestone', async () => {
      const result = await (service as any).sendActivityMilestoneReminder(activity, '2_WEEKS', 'https://app.com');

      expect(result).toBe(true);
      expect(mockNotificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({ level: 'INFO', action: 'ACTIVITY_REMINDER_2_WEEKS' }),
      );
      expect(mockWhatsAppService.sendTextMessage).toHaveBeenCalled();
    });

    it('should send in-app and WhatsApp for 1_WEEK milestone with WARNING level', async () => {
      const result = await (service as any).sendActivityMilestoneReminder(activity, '1_WEEK', 'https://app.com');

      expect(result).toBe(true);
      expect(mockNotificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({ level: 'WARNING', action: 'ACTIVITY_REMINDER_1_WEEK' }),
      );
    });

    it('should send participating town reminders', async () => {
      const incTownId = new Types.ObjectId();
      activity.includedTownIds = [incTownId];
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([createMockUserDoc()]) });

      await (service as any).sendActivityMilestoneReminder(activity, '2_WEEKS', 'https://app.com');

      expect(mockNotificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'ACTIVITY_REMINDER_PARTICIPATING' }),
      );
    });
  });

  describe('sendReportUploadWarning', () => {
    const activity = createMockActivityDoc({ hostTownId: new Types.ObjectId() });

    beforeEach(() => {
      const town = createMockTownDoc();
      mockTownModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([createMockUserDoc()]) });
      TemplateLoaderUtil.render.mockReturnValue('Warning message');
    });

    it('should send warning notification and WhatsApp', async () => {
      const result = await (service as any).sendReportUploadWarning(activity, 'https://app.com');

      expect(result).toBe(true);
      expect(mockNotificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({ level: 'WARNING', action: 'REPORT_UPLOAD_WARNING' }),
      );
      expect(mockWhatsAppService.sendTextMessage).toHaveBeenCalled();
    });
  });

  describe('getTownCoordinators', () => {
    it('should find PCs and active PCs for town', async () => {
      const townId = new Types.ObjectId();
      const users = [createMockUserDoc(), createMockUserDoc({ role: UserRole.MEMBER, isActivePC: true })];
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue(users) });

      const result = await (service as any).getTownCoordinators(townId);

      expect(result).toHaveLength(2);
      const query = mockUserModel.find.mock.calls[0][0];
      expect(query.homeTownId).toEqual(townId);
      expect(query.$or).toEqual([{ role: UserRole.PC }, { isActivePC: true }]);
    });
  });

  describe('formatDate', () => {
    it('should format date in French', () => {
      const date = new Date('2024-06-15T14:30:00Z');
      const result = (service as any).formatDate(date, 'fr');
      expect(result).toContain('15');
      expect(result).toContain('juin');
      expect(result).toContain('2024');
    });

    it('should format date in English', () => {
      const date = new Date('2024-06-15T14:30:00Z');
      const result = (service as any).formatDate(date, 'en');
      expect(result).toContain('15');
      expect(result).toContain('June');
      expect(result).toContain('2024');
    });
  });
});