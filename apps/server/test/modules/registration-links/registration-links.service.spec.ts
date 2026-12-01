import { RegistrationLinksService } from '../../../src/modules/registration-links/registration-links.service';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { RegistrationLink, User, Town } from '../../../src/database/schemas';
import { IntakeStatus } from '../../../src/database/schemas/user.schema';
import { MediaService } from '../../../src/services/media.service';
import { WhatsAppService } from '../../../src/services/whatsapp.service';
import { NotificationsService } from '../../../src/modules/notifications/notifications.service';
import { Types } from 'mongoose';
import { BadRequestAppException, ConflictAppException, ForbiddenAppException, GoneAppException, NotFoundAppException } from '../../../src/core/exceptions/app.exception';
import { ErrorCode } from '@jrs/shared';
import { UserRole } from '@jrs/shared';
import * as crypto from 'node:crypto';

jest.mock('node:crypto', () => ({
  ...jest.requireActual('node:crypto'),
  randomBytes: jest.fn(),
}));

const mockedCrypto = crypto as jest.Mocked<typeof crypto>;

const createMockLinkDoc = (overrides = {}) => ({
  _id: new Types.ObjectId(),
  token: 'abc123def456',
  title: 'Test Link',
  homeTownId: new Types.ObjectId(),
  createdBy: new Types.ObjectId(),
  expiresAt: new Date(Date.now() + 86400000),
  isActive: true,
  usageCount: 0,
  maxUses: null,
  customMessage: undefined,
  createdAt: new Date(),
  updatedAt: new Date(),
  save: jest.fn().mockResolvedValue(undefined),
  populate: jest.fn().mockResolvedValue(undefined),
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
    avatarUrl: 'http://example.com/avatar.svg',
    gender: 'MALE',
    dateOfBirth: '2000-01-01',
    isJr: true,
    homeTownId: new Types.ObjectId(),
    role: UserRole.MEMBER,
    isActivePC: false,
    intakeStatus: IntakeStatus.PENDING_REVIEW,
    registrationLinkId: new Types.ObjectId(),
    intakeNote: undefined,
    integrationDate: undefined,
    account: { hasAppAccess: false, isAccessRevoked: false, allowedReadTownIds: [] },
    preferredLanguage: 'fr',
    save: jest.fn().mockResolvedValue(undefined),
    populate: jest.fn().mockResolvedValue(undefined),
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

describe('RegistrationLinksService', () => {
  let service: RegistrationLinksService;
  let mockLinkModel: any;
  let mockUserModel: any;
  let mockTownModel: any;
  let mockMediaService: Partial<MediaService>;
  let mockNotificationsService: Partial<NotificationsService>;
  let mockWhatsAppService: Partial<WhatsAppService>;

  beforeEach(async () => {
    jest.clearAllMocks();

    mockedCrypto.randomBytes.mockReturnValue(Buffer.from('abc123def456'));

    mockLinkModel = {
      findById: jest.fn().mockReturnThis(),
      findOne: jest.fn().mockReturnThis(),
      find: jest.fn().mockReturnThis(),
      create: jest.fn(),
      exec: jest.fn().mockResolvedValue([]),
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
    };

    mockUserModel = {
      findById: jest.fn().mockReturnThis(),
      findOne: jest.fn().mockReturnThis(),
      find: jest.fn().mockReturnThis(),
      countDocuments: jest.fn().mockReturnThis(),
      create: jest.fn(),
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

    mockMediaService = {
      uploadAvatar: jest.fn().mockResolvedValue('http://localhost:3000/uploads/avatars/test.svg'),
      generateAndSaveDefaultAvatar: jest.fn().mockResolvedValue('http://localhost:3000/uploads/avatars/test.svg'),
    };

    mockNotificationsService = {
      createNotification: jest.fn().mockResolvedValue({ deliveredCount: 1 }),
    };

    mockWhatsAppService = {
      sendTextMessage: jest.fn().mockResolvedValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RegistrationLinksService,
        { provide: getModelToken(RegistrationLink.name), useValue: mockLinkModel },
        { provide: getModelToken(User.name), useValue: mockUserModel },
        { provide: getModelToken(Town.name), useValue: mockTownModel },
        { provide: MediaService, useValue: mockMediaService },
        { provide: NotificationsService, useValue: mockNotificationsService },
        { provide: WhatsAppService, useValue: mockWhatsAppService },
      ],
    }).compile();

    service = module.get<RegistrationLinksService>(RegistrationLinksService);
  });

  describe('createLink', () => {
    const currentUser = { id: 'user-1', role: UserRole.AP, homeTownId: 'town-1' };

    beforeEach(() => {
      const town = createMockTownDoc();
      mockTownModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });
      mockTownModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });
      mockLinkModel.create.mockImplementation((data) => Promise.resolve(createMockLinkDoc(data)));
    });

    it('should create link with AP-specified town', async () => {
      const result = await service.createLink({ homeTownId: 'town-2' } as any, currentUser as any);
      expect(result.homeTownId).toBe('town-2');
      expect(result.token).toBe('abc123def456');
    });

    it('should use currentUser town for PC', async () => {
      const pcUser = { ...currentUser, role: UserRole.PC };
      const result = await service.createLink({} as any, pcUser as any);
      expect(result.homeTownId).toBe('town-1');
    });

    it('should throw BadRequestAppException when no town for PC', async () => {
      const pcUser = { ...currentUser, role: UserRole.PC, homeTownId: undefined };
      await expect(service.createLink({} as any, pcUser as any)).rejects.toThrow(BadRequestAppException);
    });

    it('should validate expiration date', async () => {
      await expect(
        service.createLink({ expiresAt: '2020-01-01' } as any, currentUser as any),
      ).rejects.toThrow(BadRequestAppException);
    });

    it('should generate token and auto-title', async () => {
      const result = await service.createLink({} as any, currentUser as any);
      expect(result.token).toBe('abc123def456');
      expect(result.title).toContain('Intake');
    });

    it('should set maxUses when provided', async () => {
      const result = await service.createLink({ maxUses: 10 } as any, currentUser as any);
      expect(result.maxUses).toBe(10);
    });
  });

  describe('getLinks', () => {
    it('should filter by town for AP', async () => {
      const town = createMockTownDoc({ _id: new Types.ObjectId() });
      const link = createMockLinkDoc({ homeTownId: town._id });
      mockTownModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });
      mockLinkModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([link]) }),
        }),
      });

      const result = await service.getLinks('town-1', { role: UserRole.AP } as any);
      expect(result).toHaveLength(1);
    });

    it('should scope to PC town', async () => {
      const town = createMockTownDoc({ _id: new Types.ObjectId() });
      const link = createMockLinkDoc({ homeTownId: town._id });
      mockTownModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });
      mockLinkModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([link]) }),
        }),
      });

      const result = await service.getLinks(undefined, { role: UserRole.PC, homeTownId: town._id.toString() } as any);
      expect(result).toHaveLength(1);
    });
  });

  describe('deactivateLink', () => {
    const currentUser = { id: new Types.ObjectId().toString(), role: UserRole.AP, fullName: 'Admin', homeTownId: new Types.ObjectId().toString() };
    const townId = new Types.ObjectId();
    const link = createMockLinkDoc({ homeTownId: townId });

    beforeEach(() => {
      mockLinkModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(link) });
      mockTownModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(createMockTownDoc({ _id: townId })) });
    });

    it('should deactivate link', async () => {
      const result = await service.deactivateLink(link._id.toString(), currentUser as any);
      expect(result.success).toBe(true);
      expect(link.isActive).toBe(false);
      expect(link.save).toHaveBeenCalled();
    });

    it('should throw NotFoundAppException for non-existent link', async () => {
      mockLinkModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });

      await expect(service.deactivateLink('invalid-id', currentUser as any)).rejects.toThrow(NotFoundAppException);
    });

    it('should forbid PC from deactivating other towns links', async () => {
      const otherTownId = new Types.ObjectId().toString();
      const pcUser = { ...currentUser, role: UserRole.PC, homeTownId: otherTownId };
      link.homeTownId = new Types.ObjectId(currentUser.homeTownId);

      await expect(service.deactivateLink(link._id.toString(), pcUser as any)).rejects.toThrow(ForbiddenAppException);
    });
  });

  describe('getPublicLinkInfo', () => {
    it('should return link info with expiration status', async () => {
      const town = createMockTownDoc({ _id: new Types.ObjectId() });
      const link = createMockLinkDoc({ homeTownId: town._id, isActive: true, expiresAt: new Date(Date.now() + 86400000) });
      mockLinkModel.findOne.mockReturnValue({
        populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(link) }),
      });
      mockTownModel.find.mockReturnValue({ sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([town]) }) });

      const result = await service.getPublicLinkInfo('abc123def456');

      expect(result.token).toBe('abc123def456');
      expect(result.isExpired).toBe(false);
      expect(result.isActive).toBe(true);
      expect(result.availableTowns).toHaveLength(1);
    });

    it('should mark expired when date passed', async () => {
      const town = createMockTownDoc();
      const link = createMockLinkDoc({ homeTownId: town._id, isActive: true, expiresAt: new Date(Date.now() - 86400000) });
      mockLinkModel.findOne.mockReturnValue({
        populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(link) }),
      });
      mockTownModel.find.mockReturnValue({ sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([town]) }) });

      const result = await service.getPublicLinkInfo('abc123def456');
      expect(result.isExpired).toBe(true);
    });

    it('should throw NotFoundAppException for invalid token', async () => {
      mockLinkModel.findOne.mockReturnValue({
        populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
      });

      await expect(service.getPublicLinkInfo('invalid-token')).rejects.toThrow(NotFoundAppException);
    });
  });

  describe('publicSubmitMember', () => {
    const link = createMockLinkDoc({ isActive: true, expiresAt: new Date(Date.now() + 86400000), maxUses: null });
    const town = createMockTownDoc({ _id: link.homeTownId });
    const dto = {
      fullName: 'John Doe',
      phoneNumber: '+237 693 08 71 59',
      email: 'john@example.com',
      dateOfBirth: '2000-01-01',
      gender: 'MALE',
    };

    beforeEach(() => {
      mockLinkModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(link) });
      mockTownModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });
      mockTownModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });
      mockUserModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
      mockUserModel.create.mockImplementation((data) => Promise.resolve(createMockUserDoc(data)));
    });

    it('should create member with PENDING_REVIEW status', async () => {
      const result = await service.publicSubmitMember('abc123def456', dto as any);
      expect(result.success).toBe(true);
      expect(result.referenceCode).toMatch(/^JRS-/);
      expect(mockUserModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          intakeStatus: IntakeStatus.PENDING_REVIEW,
          account: expect.objectContaining({ hasAppAccess: false }),
        }),
      );
      expect(link.usageCount).toBe(1);
    });

    it('should throw GoneAppException for inactive link', async () => {
      link.isActive = false;
      await expect(service.publicSubmitMember('abc123def456', dto as any)).rejects.toThrow(GoneAppException);
    });

    it('should throw GoneAppException for expired link', async () => {
      link.expiresAt = new Date(Date.now() - 86400000);
      await expect(service.publicSubmitMember('abc123def456', dto as any)).rejects.toThrow(GoneAppException);
    });

    it('should throw GoneAppException when maxUses exceeded', async () => {
      link.maxUses = 1;
      link.usageCount = 1;
      await expect(service.publicSubmitMember('abc123def456', dto as any)).rejects.toThrow(GoneAppException);
    });

    it('should throw ConflictAppException for duplicate phone', async () => {
      mockUserModel.findOne.mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(createMockUserDoc()) });

      await expect(service.publicSubmitMember('abc123def456', dto as any)).rejects.toThrow(ConflictAppException);
    });

    it('should throw BadRequestAppException for age ineligible', async () => {
      await expect(service.publicSubmitMember('abc123def456', { ...dto, dateOfBirth: '1990-01-01' } as any)).rejects.toThrow(BadRequestAppException);
    });

    it('should use user-selected town when provided', async () => {
      const otherTown = createMockTownDoc({ _id: new Types.ObjectId() });
      mockTownModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(otherTown) });

      await service.publicSubmitMember('abc123def456', { ...dto, homeTownId: otherTown._id.toString() } as any);
      expect(mockUserModel.create).toHaveBeenCalledWith(
        expect.objectContaining({ homeTownId: otherTown._id }),
      );
    });
  });

  describe('getPendingReviewMembers', () => {
    it('should return pending members for town', async () => {
      const town = createMockTownDoc({ _id: new Types.ObjectId() });
      const member = createMockUserDoc({ intakeStatus: IntakeStatus.PENDING_REVIEW, homeTownId: town._id });
      mockTownModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });
      mockUserModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([member]) }),
        }),
      });

      const result = await service.getPendingReviewMembers('town-1', { role: UserRole.AP } as any);
      expect(result).toHaveLength(1);
      expect(result[0].intakeStatus).toBe(IntakeStatus.PENDING_REVIEW);
    });
  });

  describe('reviewMember', () => {
    const town = createMockTownDoc({ _id: new Types.ObjectId() });
    const member = createMockUserDoc({
      _id: new Types.ObjectId(),
      intakeStatus: IntakeStatus.PENDING_REVIEW,
      homeTownId: town._id,
      account: { hasAppAccess: false, isAccessRevoked: false },
    });
    const currentUser = { id: 'user-1', role: UserRole.AP, fullName: 'Admin', homeTownId: town._id.toString() };

    beforeEach(() => {
      mockUserModel.findById.mockReturnValue({
        populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(member) }),
      });
      mockTownModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(town) });
      mockUserModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
      mockNotificationsService.createNotification.mockResolvedValue({ deliveredCount: 1 });
    });

    it('should approve member and update fields', async () => {
      const result = await service.reviewMember(
        member._id.toString(),
        { action: IntakeReviewAction.APPROVE, grantAppAccess: true, fullName: 'Jane Doe' } as any,
        currentUser as any,
      );

      expect(result.success).toBe(true);
      expect(member.intakeStatus).toBe(IntakeStatus.APPROVED);
      expect(member.fullName).toBe('Jane Doe');
      expect(member.account.hasAppAccess).toBe(true);
      expect(mockNotificationsService.createNotification).toHaveBeenCalled();
    });

    it('should reject member and send WhatsApp', async () => {
      const result = await service.reviewMember(
        member._id.toString(),
        { action: IntakeReviewAction.REJECT, notes: 'Invalid documents' } as any,
        currentUser as any,
      );

      expect(result.success).toBe(true);
      expect(member.intakeStatus).toBe(IntakeStatus.REJECTED);
      expect(member.intakeNote).toContain('Invalid documents');
      expect(mockWhatsAppService.sendTextMessage).toHaveBeenCalled();
    });

    it('should throw NotFoundAppException for non-existent member', async () => {
      mockUserModel.findById.mockReturnValue({
        populate: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
      });

      await expect(service.reviewMember('invalid-id', { action: IntakeReviewAction.APPROVE } as any, currentUser as any)).rejects.toThrow(NotFoundAppException);
    });

    it('should throw BadRequestAppException for non-pending member', async () => {
      member.intakeStatus = IntakeStatus.APPROVED;
      await expect(service.reviewMember(member._id.toString(), { action: IntakeReviewAction.APPROVE } as any, currentUser as any)).rejects.toThrow(BadRequestAppException);
    });

    it('should forbid PC from reviewing other towns members', async () => {
      const pcUser = { ...currentUser, role: UserRole.PC, homeTownId: new Types.ObjectId().toString() };
      await expect(service.reviewMember(member._id.toString(), { action: IntakeReviewAction.APPROVE } as any, pcUser as any)).rejects.toThrow(ForbiddenAppException);
    });

    it('should throw ConflictAppException for duplicate phone on approve', async () => {
      mockUserModel.findOne.mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(createMockUserDoc({ _id: new Types.ObjectId() })) });

      await expect(
        service.reviewMember(
          member._id.toString(),
          { action: IntakeReviewAction.APPROVE, phoneNumber: '+237 699 99 99 99' } as any,
          currentUser as any,
        ),
      ).rejects.toThrow(ConflictAppException);
    });
  });
});