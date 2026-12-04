import { ErrorCode, UserRole } from '@jrs/shared';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Types } from 'mongoose';
import {
  BadRequestAppException,
  ConflictAppException,
  ForbiddenAppException,
  NotFoundAppException,
} from '../../../src/core/exceptions/app.exception';
import { Town, User } from '../../../src/database/schemas';
import {
  AccountStatus,
  IntakeStatus,
} from '../../../src/database/schemas/user.schema';
import { UsersSeeder } from '../../../src/database/seeds/seeders/users.seeder';
import { NotificationsService } from '../../../src/modules/notifications/notifications.service';
import { UsersService } from '../../../src/modules/users/users.service';
import { EmailService } from '../../../src/services/email.service';
import { MediaService } from '../../../src/services/media.service';
import { WhatsAppService } from '../../../src/services/whatsapp.service';

jest.mock('../../../src/database/seeds/seeders/users.seeder');

const createMockUserDoc = (overrides = {}) => {
  const id = new Types.ObjectId();
  const townId = new Types.ObjectId();
  return {
    _id: id,
    id: id.toString(),
    fullName: 'Test User',
    phoneNumber: '237693087159',
    email: 'test@example.com',
    avatarUrl: 'http://example.com/avatar.svg',
    gender: 'MALE',
    integrationDate: '2024-01-01',
    isWhatsappVerified: true,
    dateOfBirth: '2000-01-01',
    isJr: true,
    homeTownId: townId,
    role: UserRole.MEMBER,
    isActivePC: false,
    account: {
      hasAppAccess: true,
      isAccessRevoked: false,
      allowedReadTownIds: [townId.toString()],
      invitedBy: 'inviter-id',
      invitedAt: new Date('2024-01-01'),
    },
    transferHistory: [],
    intakeStatus: IntakeStatus.APPROVED,
    registrationLinkId: null,
    intakeNote: undefined,
    preferredLanguage: 'fr',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    save: jest.fn().mockResolvedValue(undefined),
    populate: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
};

const createMockTownDoc = (overrides = {}) => ({
  _id: new Types.ObjectId(),
  name: 'Douala',
  code: 'DLA',
  activePcCount: 0,
  ...overrides,
});

describe('UsersService', () => {
  let service: UsersService;
  let mockUserModel: any;
  let mockTownModel: any;
  let mockEmailService: Partial<EmailService>;
  let mockWhatsAppService: Partial<WhatsAppService>;
  let mockMediaService: Partial<MediaService>;
  let mockNotificationsService: Partial<NotificationsService>;

  beforeEach(async () => {
    jest.clearAllMocks();

    mockUserModel = {
      findById: jest.fn().mockReturnThis(),
      findOne: jest.fn().mockReturnThis(),
      find: jest.fn().mockReturnThis(),
      countDocuments: jest.fn().mockReturnThis(),
      findByIdAndUpdate: jest.fn().mockReturnThis(),
      findByIdAndDelete: jest.fn().mockReturnThis(),
      create: jest.fn(),
      exec: jest.fn().mockResolvedValue([]),
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
    };

    mockTownModel = {
      findById: jest.fn().mockReturnThis(),
      findOne: jest.fn().mockReturnThis(),
      find: jest.fn().mockReturnThis(),
      findByIdAndUpdate: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([]),
      populate: jest.fn().mockReturnThis(),
    };

    mockEmailService = {
      sendTemporaryPasswordEmail: jest.fn().mockResolvedValue(true),
    };

    mockWhatsAppService = {
      checkContact: jest.fn().mockResolvedValue(true),
      sendTemporaryPasswordMessage: jest.fn().mockResolvedValue(true),
    };

    mockMediaService = {
      uploadAvatar: jest
        .fn()
        .mockResolvedValue('http://localhost:3000/uploads/avatars/test.svg'),
      generateAndSaveDefaultAvatar: jest
        .fn()
        .mockResolvedValue('http://localhost:3000/uploads/avatars/test.svg'),
    };

    mockNotificationsService = {
      createNotification: jest.fn().mockResolvedValue({ deliveredCount: 1 }),
      terminateUserSession: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getModelToken(User.name), useValue: mockUserModel },
        { provide: getModelToken(Town.name), useValue: mockTownModel },
        { provide: EmailService, useValue: mockEmailService },
        { provide: WhatsAppService, useValue: mockWhatsAppService },
        { provide: MediaService, useValue: mockMediaService },
        { provide: NotificationsService, useValue: mockNotificationsService },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  describe('findById', () => {
    it('should return user document', async () => {
      const user = createMockUserDoc();
      mockUserModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(user),
      });

      const result = await service.findById(user._id);
      expect(result).toEqual(user);
    });
  });

  describe('findByPhone', () => {
    it('should sanitize phone and find user', async () => {
      const user = createMockUserDoc({ phoneNumber: '237693087159' });
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(user),
      });

      const result = await service.findByPhone('+237 693 08 71 59');
      expect(result).toEqual(user);
      expect(mockUserModel.findOne).toHaveBeenCalledWith({
        phoneNumber: '237693087159',
      });
    });
  });

  describe('findByEmail', () => {
    it('should find user by normalized email', async () => {
      const user = createMockUserDoc({ email: 'test@example.com' });
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(user),
      });

      const result = await service.findByEmail('TEST@EXAMPLE.COM');
      expect(result).toEqual(user);
      expect(mockUserModel.findOne).toHaveBeenCalledWith({
        email: 'test@example.com',
      });
    });
  });

  describe('findByIdentifier', () => {
    it('should find by email when identifier contains @', async () => {
      const user = createMockUserDoc({ email: 'test@example.com' });
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(user),
      });

      const result = await service.findByIdentifier('test@example.com');
      expect(result).toEqual(user);
    });

    it('should find by phone when identifier is numeric', async () => {
      const user = createMockUserDoc({ phoneNumber: '237693087159' });
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(user),
      });

      const result = await service.findByIdentifier('+237 693 08 71 59');
      expect(result).toEqual(user);
    });
  });

  describe('countActivePcsForTown', () => {
    it('should count active PCs for town', async () => {
      mockUserModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(2),
      });

      const count = await service.countActivePcsForTown(new Types.ObjectId());
      expect(count).toBe(2);
    });
  });

  describe('findAll', () => {
    it('should return paginated results with filters', async () => {
      const users = [
        createMockUserDoc(),
        createMockUserDoc({ _id: new Types.ObjectId() }),
      ];
      mockUserModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(2),
      });
      mockUserModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue(users),
              }),
            }),
          }),
        }),
      });

      const result = await service.findAll({ page: 1, limit: 20 });
      expect(result.total).toBe(2);
      expect(result.items).toHaveLength(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should filter by townIds CSV', async () => {
      const townId1 = new Types.ObjectId();
      const townId2 = new Types.ObjectId();
      mockTownModel.findOne
        .mockReturnValueOnce({
          exec: jest.fn().mockResolvedValue({ _id: townId1 }),
        })
        .mockReturnValueOnce({
          exec: jest.fn().mockResolvedValue({ _id: townId2 }),
        });
      mockUserModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });
      mockUserModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest
                .fn()
                .mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
            }),
          }),
        }),
      });

      await service.findAll({ townIds: 'DLA,YDE' });
      expect(mockTownModel.findOne).toHaveBeenCalledTimes(2);
    });

    it('should scope non-AP users to their town', async () => {
      const userTownId = new Types.ObjectId();
      mockUserModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });
      mockUserModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest
                .fn()
                .mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
            }),
          }),
        }),
      });

      await service.findAll({}, undefined, {
        role: UserRole.PC,
        homeTownId: userTownId.toString(),
      });
      expect(mockUserModel.find).toHaveBeenCalledWith(
        expect.objectContaining({ homeTownId: userTownId }),
        expect.anything(),
      );
    });

    it('should apply search regex on name/phone/email', async () => {
      mockUserModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });
      mockUserModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest
                .fn()
                .mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
            }),
          }),
        }),
      });

      await service.findAll({ search: 'John' });
      const filterArg = mockUserModel.find.mock.calls[0][0];
      expect(filterArg.$and).toBeDefined();
      const searchCondition = filterArg.$and.find((c: any) => c.$or);
      expect(searchCondition).toBeDefined();
    });
  });

  describe('getStats', () => {
    it('should return all stat counts', async () => {
      mockUserModel.countDocuments
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(100) }) // totalMembers
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(80) }) // activeJrCount
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(2) }) // activePcCount
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(90) }) // appAccessCount
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(5) }); // pendingActivationCount

      const stats = await service.getStats();
      expect(stats.totalMembers).toBe(100);
      expect(stats.activeJrCount).toBe(80);
      expect(stats.activePcCount).toBe(2);
      expect(stats.appAccessCount).toBe(90);
      expect(stats.pendingActivationCount).toBe(5);
    });
  });

  describe('findMemberDetail', () => {
    it('should return mapped user when found', async () => {
      const user = createMockUserDoc();
      mockUserModel.findById.mockReturnValue({
        populate: jest
          .fn()
          .mockReturnValue({ exec: jest.fn().mockResolvedValue(user) }),
      });

      const result = await service.findMemberDetail(user._id.toString());
      expect(result.id).toBe(user._id.toString());
    });

    it('should throw NotFoundAppException when user not found', async () => {
      mockUserModel.findById.mockReturnValue({
        populate: jest
          .fn()
          .mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
      });

      await expect(service.findMemberDetail('invalid-id')).rejects.toThrow(
        NotFoundAppException,
      );
    });
  });

  describe('createMember', () => {
    const validDto = {
      fullName: 'John Doe',
      phoneNumber: '+237 693 08 71 59',
      email: 'john@example.com',
      dateOfBirth: '2000-01-01',
      role: UserRole.MEMBER,
      hasAppAccess: true,
      gender: 'MALE',
      preferredLanguage: 'fr',
    };

    const currentUser = {
      id: 'user-1',
      role: UserRole.AP,
      homeTownId: 'town-1',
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
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });
      mockWhatsAppService.checkContact.mockResolvedValue(true);
      mockMediaService.generateAndSaveDefaultAvatar.mockResolvedValue(
        'http://avatar.svg',
      );
      mockUserModel.create.mockImplementation((data) =>
        Promise.resolve(createMockUserDoc(data)),
      );
    });

    it('should create member with all validations', async () => {
      const result = await service.createMember(
        validDto as any,
        currentUser as any,
      );

      expect(result.fullName).toBe('John Doe');
      expect(result.phoneNumber).toBe('237693087159');
      expect(mockWhatsAppService.checkContact).toHaveBeenCalled();
      expect(mockMediaService.generateAndSaveDefaultAvatar).toHaveBeenCalled();
      expect(mockNotificationsService.createNotification).toHaveBeenCalled();
    });

    it('should throw BadRequestAppException for invalid phone', async () => {
      await expect(
        service.createMember(
          { ...validDto, phoneNumber: 'invalid' },
          currentUser as any,
        ),
      ).rejects.toThrow(BadRequestAppException);
    });

    it('should throw ConflictAppException for duplicate phone', async () => {
      mockUserModel.findOne.mockReturnValueOnce({
        exec: jest.fn().mockResolvedValue(createMockUserDoc()),
      });

      await expect(
        service.createMember(validDto as any, currentUser as any),
      ).rejects.toThrow(ConflictAppException);
    });

    it('should throw ConflictAppException for duplicate email', async () => {
      mockUserModel.findOne
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(null) }) // phone check
        .mockReturnValueOnce({
          exec: jest.fn().mockResolvedValue(createMockUserDoc()),
        }); // email check

      await expect(
        service.createMember(validDto as any, currentUser as any),
      ).rejects.toThrow(ConflictAppException);
    });

    it('should throw BadRequestAppException for age ineligible JR', async () => {
      await expect(
        service.createMember(
          { ...validDto, dateOfBirth: '1990-01-01' },
          currentUser as any,
        ),
      ).rejects.toThrow(BadRequestAppException);
    });

    it('should throw BadRequestAppException when PC quota exceeded', async () => {
      mockUserModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(2),
      });

      await expect(
        service.createMember(
          { ...validDto, role: UserRole.PC },
          currentUser as any,
        ),
      ).rejects.toThrow(BadRequestAppException);
    });

    it('should upload avatar when file provided', async () => {
      const mockFile = { buffer: Buffer.from('test') } as any;
      await service.createMember(
        validDto as any,
        currentUser as any,
        undefined,
        mockFile,
      );
      expect(mockMediaService.uploadAvatar).toHaveBeenCalledWith(mockFile);
    });
  });

  describe('updateMember', () => {
    const user = createMockUserDoc();
    const currentUser = { id: 'user-1', role: UserRole.AP, fullName: 'Admin' };

    beforeEach(() => {
      mockUserModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(user),
      });
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });
      mockTownModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(createMockTownDoc()),
      });
      mockUserModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(1),
      });
    });

    it('should update member fields', async () => {
      const result = await service.updateMember(
        user._id.toString(),
        { fullName: 'Jane Doe' },
        currentUser as any,
      );
      expect(result.fullName).toBe('Jane Doe');
      expect(user.save).toHaveBeenCalled();
    });

    it('should throw NotFoundAppException for non-existent member', async () => {
      mockUserModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.updateMember('invalid-id', {}, currentUser as any),
      ).rejects.toThrow(NotFoundAppException);
    });

    it('should throw ConflictAppException for duplicate phone', async () => {
      mockUserModel.findOne.mockReturnValueOnce({
        exec: jest
          .fn()
          .mockResolvedValue(createMockUserDoc({ _id: new Types.ObjectId() })),
      });

      await expect(
        service.updateMember(
          user._id.toString(),
          { phoneNumber: '+237 699 99 99 99' },
          currentUser as any,
        ),
      ).rejects.toThrow(ConflictAppException);
    });

    it('should regenerate avatar when gender changed and avatar is auto-generated', async () => {
      user.avatarUrl = 'http://localhost:3000/uploads/avatars/old.svg';
      await service.updateMember(
        user._id.toString(),
        { gender: 'FEMALE' },
        currentUser as any,
      );
      expect(mockMediaService.generateAndSaveDefaultAvatar).toHaveBeenCalled();
    });
  });

  describe('updateAccess', () => {
    const user = createMockUserDoc({
      account: {
        hasAppAccess: false,
        isAccessRevoked: false,
        allowedReadTownIds: [],
      },
    });
    const currentUser = { id: 'user-1', role: UserRole.AP, fullName: 'Admin' };

    beforeEach(() => {
      mockUserModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(user),
      });
      mockTownModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(createMockTownDoc()),
      });
      mockUserModel.find.mockReturnValue({
        select: jest
          .fn()
          .mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
      });
    });

    it('should grant app access and dispatch credentials', async () => {
      const result = await service.updateAccess(
        user._id.toString(),
        { hasAppAccess: true },
        currentUser as any,
      );
      expect(result.account.hasAppAccess).toBe(true);
      expect(result.account.status).toBe(AccountStatus.MUST_CHANGE_PASSWORD);
      expect(
        mockWhatsAppService.sendTemporaryPasswordMessage,
      ).toHaveBeenCalled();
    });

    it('should revoke access and terminate session', async () => {
      user.account.hasAppAccess = true;
      const result = await service.updateAccess(
        user._id.toString(),
        { isAccessRevoked: true },
        currentUser as any,
      );
      expect(result.account.isAccessRevoked).toBe(true);
      expect(result.account.status).toBe(AccountStatus.REVOKED);
      expect(
        mockNotificationsService.terminateUserSession,
      ).toHaveBeenCalledWith(user._id.toString());
    });

    it('should resend invite when requested', async () => {
      user.isTemporaryPassword = true;
      const result = await service.updateAccess(
        user._id.toString(),
        { resendInvite: true },
        currentUser as any,
      );
      expect(result.account.hasAppAccess).toBe(true);
      expect(
        mockWhatsAppService.sendTemporaryPasswordMessage,
      ).toHaveBeenCalled();
    });
  });

  describe('deleteMember', () => {
    const user = createMockUserDoc({ role: UserRole.MEMBER });
    const currentUser = { id: 'user-1', role: UserRole.AP, fullName: 'Admin' };

    beforeEach(() => {
      mockUserModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(user),
        populate: jest.fn().mockResolvedValue(user),
      });
      mockTownModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(createMockTownDoc()),
      });
      mockUserModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });
    });

    it('should delete member when currentUser is AP', async () => {
      await service.deleteMember(user._id.toString(), currentUser as any);
      expect(mockUserModel.findByIdAndDelete).toHaveBeenCalledWith(user._id);
      expect(mockNotificationsService.createNotification).toHaveBeenCalled();
    });

    it('should throw ForbiddenAppException when currentUser is not AP', async () => {
      const pcUser = { ...currentUser, role: UserRole.PC };
      await expect(
        service.deleteMember(user._id.toString(), pcUser as any),
      ).rejects.toThrow(ForbiddenAppException);
    });
  });

  describe('transferMember', () => {
    const user = createMockUserDoc({
      role: UserRole.MEMBER,
      homeTownId: new Types.ObjectId(),
    });
    const currentUser = {
      id: 'user-1',
      role: UserRole.AP,
      fullName: 'Admin',
      homeTownId: user.homeTownId,
    };
    const destTown = createMockTownDoc({ _id: new Types.ObjectId() });

    beforeEach(() => {
      mockUserModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(user),
      });
      mockTownModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(destTown),
      });
      mockTownModel.findById.mockReturnValueOnce({
        exec: jest.fn().mockResolvedValue(createMockTownDoc()),
      });
      mockNotificationsService.createNotification.mockResolvedValue({
        deliveredCount: 1,
      });
    });

    it('should transfer member to new town', async () => {
      const result = await service.transferMember(
        user._id.toString(),
        { toTownId: destTown._id.toString(), reason: 'Moved' },
        currentUser as any,
      );

      expect(result.homeTownId).toBe(destTown._id.toString());
      expect(user.transferHistory).toHaveLength(1);
      expect(user.transferHistory[0].toTownId).toBe(destTown._id.toString());
    });

    it('should reset PC status when transferring PC', async () => {
      user.isActivePC = true;
      user.role = UserRole.PC;

      await service.transferMember(
        user._id.toString(),
        { toTownId: destTown._id.toString() },
        currentUser as any,
      );

      expect(user.isActivePC).toBe(false);
      expect(user.role).toBe(UserRole.MEMBER);
    });

    it('should throw BadRequestAppException for transfer to same town', async () => {
      await expect(
        service.transferMember(
          user._id.toString(),
          { toTownId: user.homeTownId.toString() },
          currentUser as any,
        ),
      ).rejects.toThrow(BadRequestAppException);
    });

    it('should forbid PC from transferring members from other towns', async () => {
      const pcUser = {
        ...currentUser,
        role: UserRole.PC,
        homeTownId: new Types.ObjectId().toString(),
      };
      await expect(
        service.transferMember(
          user._id.toString(),
          { toTownId: destTown._id.toString() },
          pcUser as any,
        ),
      ).rejects.toThrow(ForbiddenAppException);
    });
  });

  describe('changeTownPc', () => {
    const townId = new Types.ObjectId();
    const newPc = createMockUserDoc({
      _id: new Types.ObjectId(),
      role: UserRole.MEMBER,
      homeTownId: townId,
    });
    const outgoingPc = createMockUserDoc({
      _id: new Types.ObjectId(),
      role: UserRole.PC,
      isActivePC: true,
      homeTownId: townId,
    });
    const currentUser = {
      id: 'user-1',
      role: UserRole.AP,
      fullName: 'Admin',
      homeTownId: townId,
    };

    beforeEach(() => {
      mockUserModel.findById
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(newPc) }) // new PC
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(outgoingPc) }); // outgoing PC
      mockTownModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(createMockTownDoc({ _id: townId })),
      });
      mockUserModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });
      mockNotificationsService.createNotification.mockResolvedValue({
        deliveredCount: 1,
      });
    });

    it('should transfer PC leadership with demotion', async () => {
      const result = await service.changeTownPc(
        {
          townId: townId.toString(),
          newPcUserId: newPc._id.toString(),
          outgoingPcUserId: outgoingPc._id.toString(),
          outgoingPcDisposition: 'demote',
        },
        currentUser as any,
      );

      expect(outgoingPc.role).toBe(UserRole.MEMBER);
      expect(outgoingPc.isActivePC).toBe(false);
      expect(outgoingPc.account.isAccessRevoked).toBe(false);
      expect(newPc.role).toBe(UserRole.PC);
      expect(newPc.isActivePC).toBe(true);
      expect(result.newPc).toBe(newPc);
      expect(result.outgoingPc).toBe(outgoingPc);
    });

    it('should revoke outgoing PC access when disposition is revoke_access', async () => {
      const result = await service.changeTownPc(
        {
          townId: townId.toString(),
          newPcUserId: newPc._id.toString(),
          outgoingPcUserId: outgoingPc._id.toString(),
          outgoingPcDisposition: 'revoke_access',
        },
        currentUser as any,
      );

      expect(outgoingPc.account.isAccessRevoked).toBe(true);
      expect(outgoingPc.account.hasAppAccess).toBe(false);
    });

    it('should throw ForbiddenAppException when currentUser is not AP or town PC', async () => {
      const regularUser = { ...currentUser, role: UserRole.MEMBER };
      await expect(
        service.changeTownPc(
          { townId: townId.toString(), newPcUserId: newPc._id.toString() },
          regularUser as any,
        ),
      ).rejects.toThrow(ForbiddenAppException);
    });

    it('should throw BadRequestAppException when PC quota exceeded', async () => {
      mockUserModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(2),
      });

      await expect(
        service.changeTownPc(
          { townId: townId.toString(), newPcUserId: newPc._id.toString() },
          currentUser as any,
        ),
      ).rejects.toThrow(BadRequestAppException);
    });
  });

  describe('updateLanguagePreference', () => {
    it('should update language preference', async () => {
      const user = createMockUserDoc({ preferredLanguage: 'fr' });
      mockUserModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ ...user, preferredLanguage: 'en' }),
      });

      const result = await service.updateLanguagePreference(
        user._id.toString(),
        'en',
      );
      expect(result.preferredLanguage).toBe('en');
    });

    it('should throw BadRequestAppException for invalid language', async () => {
      await expect(
        service.updateLanguagePreference('user-id', 'es' as any),
      ).rejects.toThrow(BadRequestAppException);
    });

    it('should throw NotFoundAppException for non-existent user', async () => {
      mockUserModel.findByIdAndUpdate.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.updateLanguagePreference('invalid-id', 'en'),
      ).rejects.toThrow(NotFoundAppException);
    });
  });
});
