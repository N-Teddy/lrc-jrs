import { Types } from 'mongoose';
import { UserMapperUtil } from '../../src/core/utils/user-mapper.util';

describe('UserMapperUtil', () => {
  const createMockUserDoc = (overrides = {}) => {
    const townId = new Types.ObjectId();
    const mockDoc = {
      _id: new Types.ObjectId(),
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
      role: 'MEMBER',
      isActivePC: false,
      account: {
        hasAppAccess: true,
        isAccessRevoked: false,
        allowedReadTownIds: [townId.toString()],
        invitedBy: 'inviter-id',
        invitedAt: new Date('2024-01-01'),
      },
      transferHistory: [],
      intakeStatus: 'APPROVED',
      registrationLinkId: null,
      intakeNote: undefined,
      preferredLanguage: 'fr',
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
      ...overrides,
    };
    return mockDoc;
  };

  describe('mapUser', () => {
    it('should map all basic fields correctly', () => {
      const doc = createMockUserDoc();
      const result = UserMapperUtil.mapUser(doc as any);

      expect(result.id).toBe(doc._id.toString());
      expect(result.fullName).toBe(doc.fullName);
      expect(result.phoneNumber).toBe(doc.phoneNumber);
      expect(result.email).toBe(doc.email);
      expect(result.avatarUrl).toBe(doc.avatarUrl);
      expect(result.gender).toBe(doc.gender);
      expect(result.integrationDate).toBe(doc.integrationDate);
      expect(result.isWhatsappVerified).toBe(doc.isWhatsappVerified);
      expect(result.dateOfBirth).toBe(doc.dateOfBirth);
      expect(result.isJr).toBe(doc.isJr);
      expect(result.role).toBe(doc.role);
      expect(result.isActivePC).toBe(doc.isActivePC);
    });

    it('should map homeTownId when not populated', () => {
      const townId = new Types.ObjectId();
      const doc = createMockUserDoc({ homeTownId: townId });
      const result = UserMapperUtil.mapUser(doc as any);

      expect(result.homeTownId).toBe(townId.toString());
      expect(result.homeTown).toBeUndefined();
    });

    it('should map homeTown when populated with name and code', () => {
      const townId = new Types.ObjectId();
      const doc = createMockUserDoc({
        homeTownId: {
          _id: townId,
          name: 'Douala',
          code: 'DLA',
        },
      });
      const result = UserMapperUtil.mapUser(doc as any);

      expect(result.homeTownId).toBe(townId.toString());
      expect(result.homeTown).toEqual({
        id: townId.toString(),
        name: 'Douala',
        code: 'DLA',
        activePcCount: 0,
      });
    });

    it('should map account fields with defaults', () => {
      const doc = createMockUserDoc({
        account: {
          hasAppAccess: true,
          isAccessRevoked: false,
          allowedReadTownIds: ['town1', 'town2'],
          invitedBy: 'inviter-id',
          invitedAt: new Date('2024-01-01'),
        },
      });
      const result = UserMapperUtil.mapUser(doc as any);

      expect(result.account.hasAppAccess).toBe(true);
      expect(result.account.isAccessRevoked).toBe(false);
      expect(result.account.allowedReadTownIds).toEqual(['town1', 'town2']);
      expect(result.account.invitedBy).toBe('inviter-id');
      expect(result.account.invitedAt).toBe('2024-01-01T00:00:00.000Z');
    });

    it('should default account fields when not provided', () => {
      const doc = createMockUserDoc({ account: {} });
      const result = UserMapperUtil.mapUser(doc as any);

      expect(result.account.hasAppAccess).toBe(true);
      expect(result.account.isAccessRevoked).toBe(false);
      expect(result.account.allowedReadTownIds).toEqual([]);
      expect(result.account.invitedBy).toBeUndefined();
      expect(result.account.invitedAt).toBeUndefined();
    });

    it('should map transferHistory', () => {
      const doc = createMockUserDoc({
        transferHistory: [
          {
            fromTownId: 'town1',
            toTownId: 'town2',
            transferredAt: '2024-06-01T00:00:00.000Z',
            transferredBy: 'PC User',
            reason: 'Moved',
          },
        ],
      });
      const result = UserMapperUtil.mapUser(doc as any);

      expect(result.transferHistory).toHaveLength(1);
      expect(result.transferHistory[0]).toEqual({
        fromTownId: 'town1',
        toTownId: 'town2',
        transferredAt: '2024-06-01T00:00:00.000Z',
        transferredBy: 'PC User',
        reason: 'Moved',
      });
    });

    it('should map intake fields', () => {
      const doc = createMockUserDoc({
        intakeStatus: 'PENDING_REVIEW',
        registrationLinkId: new Types.ObjectId(),
        intakeNote: 'Some note',
      });
      const result = UserMapperUtil.mapUser(doc as any);

      expect(result.intakeStatus).toBe('PENDING_REVIEW');
      expect(result.registrationLinkId).toBe(doc.registrationLinkId.toString());
      expect(result.intakeNote).toBe('Some note');
    });

    it('should default preferredLanguage to fr', () => {
      const doc = createMockUserDoc({ preferredLanguage: undefined });
      const result = UserMapperUtil.mapUser(doc as any);
      expect(result.preferredLanguage).toBe('fr');
    });

    it('should convert createdAt and updatedAt to ISO strings', () => {
      const doc = createMockUserDoc({
        createdAt: new Date('2024-01-01T12:00:00.000Z'),
        updatedAt: new Date('2024-06-01T12:00:00.000Z'),
      });
      const result = UserMapperUtil.mapUser(doc as any);

      expect(result.createdAt).toBe('2024-01-01T12:00:00.000Z');
      expect(result.updatedAt).toBe('2024-06-01T12:00:00.000Z');
    });
  });
});