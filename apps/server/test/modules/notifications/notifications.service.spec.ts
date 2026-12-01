import { NotificationsService } from '../../../src/modules/notifications/notifications.service';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { User, Town } from '../../../src/database/schemas';
import { Notification } from '../../../src/database/schemas/notification.schema';
import { AccountStatus } from '../../../src/database/schemas/user.schema';
import { NotificationsGateway } from '../../../src/modules/notifications/notifications.gateway';
import { PushNotificationService } from '../../../src/modules/notifications/push-notification.service';
import { Types } from 'mongoose';
import { BadRequestAppException, NotFoundAppException } from '../../../src/core/exceptions/app.exception';
import { ErrorCode } from '@jrs/shared';
import { UserRole } from '@jrs/shared';

const createMockUserDoc = (overrides = {}) => {
  const _id = overrides._id || new Types.ObjectId();
  return {
    _id,
    id: _id.toString(),
    fullName: 'Test User',
    phoneNumber: '237693087159',
    email: 'test@example.com',
    role: UserRole.MEMBER,
    homeTownId: new Types.ObjectId(),
    account: {
      hasAppAccess: true,
      isAccessRevoked: false,
      status: AccountStatus.ACTIVE,
      allowedReadTownIds: [],
    },
    pushTokens: [{ token: 'ExponentPushToken[abc]', platform: 'ios' }],
    ...overrides,
  };
};

const mockUserDoc = createMockUserDoc();

const createMockTownDoc = (overrides = {}) => ({
  _id: new Types.ObjectId(),
  name: 'Douala',
  code: 'DLA',
  ...overrides,
});

describe('NotificationsService', () => {
  let service: NotificationsService;
  let mockNotificationModel: any;
  let mockUserModel: any;
  let mockTownModel: any;
  let mockGateway: Partial<NotificationsGateway>;
  let mockPushService: Partial<PushNotificationService>;

  beforeEach(async () => {
    jest.clearAllMocks();

    mockNotificationModel = {
      insertMany: jest.fn().mockImplementation((docs) =>
        Promise.resolve(
          docs.map((d: any, idx: number) => ({
            _id: `mock-id-${idx}`,
            ...d,
            createdAt: new Date(),
          })),
        ),
      ),
      countDocuments: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(1),
      }),
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              lean: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue([]),
              }),
            }),
          }),
        }),
      }),
      findOneAndUpdate: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: 'notif-1', read: true, recipientId: 'user-id', townId: 'town-id', level: 'INFO', titleKey: 'test', bodyKey: 'test', createdAt: new Date() }),
      }),
      updateMany: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
      }),
    };

    mockUserModel = {
      findById: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      }),
      find: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue([]),
        select: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockReturnThis(),
      }),
      updateMany: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
      }),
      findByIdAndUpdate: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({}),
      }),
    };

    mockTownModel = {
      findOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      }),
      find: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue([]),
      }),
    };

    mockGateway = {
      emitToUser: jest.fn(),
      emitUnreadCount: jest.fn(),
      terminateSession: jest.fn(),
    };

    mockPushService = {
      sendPushNotifications: jest.fn().mockResolvedValue({ invalidTokens: [] }),
      isExpoPushToken: jest.fn().mockImplementation((token: string) =>
        token.startsWith('ExponentPushToken[') || token.startsWith('ExpoPushToken['),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: getModelToken(Notification.name), useValue: mockNotificationModel },
        { provide: getModelToken(User.name), useValue: mockUserModel },
        { provide: getModelToken(Town.name), useValue: mockTownModel },
        { provide: NotificationsGateway, useValue: mockGateway },
        { provide: PushNotificationService, useValue: mockPushService },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
  });

  describe('createNotification', () => {
    const actorId = new Types.ObjectId().toString();
    const recipientId = new Types.ObjectId().toString();
    const townId = new Types.ObjectId().toString();

    beforeEach(() => {
      mockTownModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
      mockUserModel.find.mockReturnValue({
        exec: jest.fn().mockResolvedValue([createMockUserDoc({ _id: new Types.ObjectId(recipientId) })]),
      });
    });

    it('should deliver to specified userIds', async () => {
      const result = await service.createNotification(
        {
          target: { userIds: [recipientId] },
          level: 'INFO',
          titleKey: 'test.title',
          bodyKey: 'test.body',
          sendPush: true,
        },
        actorId,
      );

      expect(result.deliveredCount).toBe(1);
      expect(mockNotificationModel.insertMany).toHaveBeenCalled();
      const insertedDocs = mockNotificationModel.insertMany.mock.calls[0][0];
      expect(insertedDocs[0].recipientId).toBe(recipientId);
    });

    it('should filter by roles', async () => {
      const pcUser = createMockUserDoc({ role: UserRole.PC });
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([pcUser]) });

      await service.createNotification(
        {
          target: { roles: [UserRole.PC] },
          level: 'INFO',
          titleKey: 'test.title',
          bodyKey: 'test.body',
        },
        actorId,
      );

      const query = mockUserModel.find.mock.calls[0][0];
      expect(query.role).toEqual({ $in: [UserRole.PC] });
    });

    it('should scope to townIds', async () => {
      const town = createMockTownDoc({ _id: new Types.ObjectId(townId) });
      mockTownModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });
      const townUser = createMockUserDoc({ homeTownId: town._id });
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([townUser]) });

      await service.createNotification(
        {
          target: { townIds: [townId] },
          level: 'INFO',
          titleKey: 'test.title',
          bodyKey: 'test.body',
        },
        actorId,
      );

      const query = mockUserModel.find.mock.calls[0][0];
      expect(query.homeTownId).toEqual({ $in: [town._id] });
    });

    it('should include APs when town-scoped and roles include AP', async () => {
      const town = createMockTownDoc({ _id: new Types.ObjectId(townId) });
      mockTownModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });
      const apUser = createMockUserDoc({ role: UserRole.AP, homeTownId: new Types.ObjectId() });
      const pcUser = createMockUserDoc({ role: UserRole.PC, homeTownId: town._id });
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([apUser, pcUser]) });

      await service.createNotification(
        {
          target: { townId, roles: [UserRole.AP, UserRole.PC] },
          level: 'INFO',
          titleKey: 'test.title',
          bodyKey: 'test.body',
        },
        actorId,
      );

      const query = mockUserModel.find.mock.calls[0][0];
      expect(query.$or).toBeDefined();
      expect(query.$or[0].homeTownId).toEqual({ $in: [town._id] });
      expect(query.$or[1].role).toBe(UserRole.AP);
    });

    it('should exclude specified users', async () => {
      const user1 = createMockUserDoc({ _id: new Types.ObjectId() });
      const user2 = createMockUserDoc({ _id: new Types.ObjectId() });
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([user1, user2]) });

      await service.createNotification(
        {
          target: { userIds: [user1.id, user2.id], excludeUserIds: [user1.id] },
          level: 'INFO',
          titleKey: 'test.title',
          bodyKey: 'test.body',
        },
        actorId,
      );

      const insertedDocs = mockNotificationModel.insertMany.mock.calls[0][0];
      expect(insertedDocs.length).toBe(1);
      expect(insertedDocs[0].recipientId).toBe(user2.id);
    });

    it('should fallback to actor when exclusions leave no recipients', async () => {
      const actor = createMockUserDoc({ _id: new Types.ObjectId(actorId) });
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([actor]) });
      mockUserModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(actor) });

      await service.createNotification(
        {
          target: { userIds: [actorId], excludeUserIds: [actorId] },
          level: 'INFO',
          titleKey: 'test.title',
          bodyKey: 'test.body',
        },
        actorId,
      );

      const insertedDocs = mockNotificationModel.insertMany.mock.calls[0][0];
      expect(insertedDocs.length).toBe(1);
      expect(insertedDocs[0].recipientId).toBe(actorId);
    });

    it('should return 0 delivered when no eligible recipients', async () => {
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([]) });

      const result = await service.createNotification(
        {
          target: { userIds: [] },
          level: 'INFO',
          titleKey: 'test.title',
          bodyKey: 'test.body',
        },
        actorId,
      );

      expect(result.deliveredCount).toBe(0);
      expect(mockNotificationModel.insertMany).not.toHaveBeenCalled();
    });

    it('should emit WebSocket to each recipient', async () => {
      const user = createMockUserDoc({ _id: new Types.ObjectId(recipientId) });
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([user]) });

      await service.createNotification(
        {
          target: { userIds: [recipientId] },
          level: 'INFO',
          titleKey: 'test.title',
          bodyKey: 'test.body',
        },
        actorId,
      );

      expect(mockGateway.emitToUser).toHaveBeenCalledWith(recipientId, expect.objectContaining({
        titleKey: 'test.title',
        recipientId,
      }));
    });

    it('should send push notifications for users with tokens', async () => {
      const user = createMockUserDoc({ pushTokens: [{ token: 'ExponentPushToken[abc]', platform: 'ios' }] });
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([user]) });

      await service.createNotification(
        {
          target: { userIds: [user.id] },
          level: 'INFO',
          titleKey: 'test.title',
          bodyKey: 'test.body',
          sendPush: true,
        },
        actorId,
      );

      expect(mockPushService.sendPushNotifications).toHaveBeenCalledWith(
        expect.arrayContaining([expect.objectContaining({ to: 'ExponentPushToken[abc]' })]),
      );
    });

    it('should prune invalid tokens after push', async () => {
      const user = createMockUserDoc({ pushTokens: [{ token: 'ExponentPushToken[invalid]', platform: 'ios' }] });
      mockUserModel.find.mockReturnValue({ exec: jest.fn().mockResolvedValue([user]) });
      mockPushService.sendPushNotifications.mockResolvedValue({ invalidTokens: ['ExponentPushToken[invalid]'] });

      await service.createNotification(
        {
          target: { userIds: [user.id] },
          level: 'INFO',
          titleKey: 'test.title',
          bodyKey: 'test.body',
          sendPush: true,
        },
        actorId,
      );

      expect(mockUserModel.updateMany).toHaveBeenCalledWith(
        { 'pushTokens.token': { $in: ['ExponentPushToken[invalid]'] } },
        { $pull: { pushTokens: { token: { $in: ['ExponentPushToken[invalid]'] } } } },
      );
    });
  });

  describe('getUserNotifications', () => {
    it('should return paginated notifications', async () => {
      mockNotificationModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              lean: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue([
                  { _id: 'notif-1', recipientId: 'user-1', read: false, createdAt: new Date() },
                ]),
              }),
            }),
          }),
        }),
      });
      mockNotificationModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(1),
      });

      const result = await service.getUserNotifications('user-1', { page: 1, limit: 20 });

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.totalPages).toBe(1);
    });

    it('should filter unread only when requested', async () => {
      mockNotificationModel.find.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
            }),
          }),
        }),
      });
      mockNotificationModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });

      await service.getUserNotifications('user-1', { unreadOnly: true });

      const query = mockNotificationModel.find.mock.calls[0][0];
      expect(query.read).toBe(false);
    });
  });

  describe('getUnreadCount', () => {
    it('should return count of unread notifications', async () => {
      mockNotificationModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(5),
      });

      const count = await service.getUnreadCount('user-1');

      expect(count).toBe(5);
      expect(mockNotificationModel.countDocuments).toHaveBeenCalledWith({ recipientId: 'user-1', read: false });
    });
  });

  describe('markAsRead', () => {
    it('should mark notification as read', async () => {
      const userId = new Types.ObjectId().toString();
      const notificationId = new Types.ObjectId().toString();
      const notif = { _id: notificationId, recipientId: userId, read: true, readAt: new Date(), createdAt: new Date() };
      mockNotificationModel.findOneAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue(notif),
      });

      const result = await service.markAsRead(userId, notificationId);

      expect(result.read).toBe(true);
      expect(result._id).toBe(notificationId);
      expect(mockGateway.emitUnreadCount).toHaveBeenCalledWith(userId, expect.any(Number));
    });

    it('should throw BadRequestAppException for invalid notificationId', async () => {
      await expect(service.markAsRead('user-1', 'invalid-id')).rejects.toThrow(BadRequestAppException);
    });

    it('should throw NotFoundAppException for non-existent notification', async () => {
      mockNotificationModel.findOneAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.markAsRead('user-1', new Types.ObjectId().toString())).rejects.toThrow(NotFoundAppException);
    });
  });

  describe('markAllAsRead', () => {
    it('should mark all unread as read', async () => {
      const userId = new Types.ObjectId().toString();
      mockNotificationModel.updateMany.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ modifiedCount: 3 }),
      });

      const result = await service.markAllAsRead(userId);

      expect(result.modifiedCount).toBe(3);
      expect(mockGateway.emitUnreadCount).toHaveBeenCalledWith(userId, 0);
    });
  });

  describe('registerPushToken', () => {
    it('should register valid Expo push token', async () => {
      const userId = new Types.ObjectId().toString();
      const token = 'ExponentPushToken[abc123]';
      mockUserModel.updateMany.mockReturnValue({
        exec: jest.fn().mockResolvedValue({}),
      });
      mockUserModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue({}),
      });

      const result = await service.registerPushToken(userId, { token, platform: 'ios', deviceName: 'iPhone' } as any);

      expect(result.success).toBe(true);
      expect(mockUserModel.updateMany).toHaveBeenCalledWith(
        { 'pushTokens.token': token },
        { $pull: { pushTokens: { token } } },
      );
      expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledWith(
        new Types.ObjectId(userId),
        { $push: { pushTokens: expect.objectContaining({ token, platform: 'ios', deviceName: 'iPhone' }) } },
      );
    });

    it('should throw BadRequestAppException for invalid token format', async () => {
      await expect(service.registerPushToken(new Types.ObjectId().toString(), { token: 'invalid-token' } as any)).rejects.toThrow(BadRequestAppException);
    });
  });

  describe('removePushToken', () => {
    it('should remove push token', async () => {
      const userId = new Types.ObjectId().toString();
      const token = 'ExponentPushToken[abc123]';
      mockUserModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue({}),
      });

      const result = await service.removePushToken(userId, token);

      expect(result.success).toBe(true);
      expect(mockUserModel.findByIdAndUpdate).toHaveBeenCalledWith(
        new Types.ObjectId(userId),
        { $pull: { pushTokens: { token } } },
      );
    });
  });

  describe('terminateUserSession', () => {
    it('should delegate to gateway', () => {
      service.terminateUserSession('user-1', 'ACCESS_REVOKED');
      expect(mockGateway.terminateSession).toHaveBeenCalledWith('user-1', 'ACCESS_REVOKED');
    });
  });
});