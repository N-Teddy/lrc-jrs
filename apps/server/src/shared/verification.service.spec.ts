import { ErrorCode } from '@jrs/shared';
import { Types } from 'mongoose';
import {
  BadRequestAppException,
  NotFoundAppException,
} from '../core/exceptions/app.exception';
import { VerificationService } from './verification.service';

describe('VerificationService', () => {
  const userModel = {
    countDocuments: jest.fn(),
  } as any;

  let service: VerificationService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new VerificationService(userModel);
  });

  describe('require', () => {
    it('returns the matching document', async () => {
      const document = { _id: new Types.ObjectId(), name: 'match' };
      const model = {
        findOne: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(document),
        }),
      } as any;

      await expect(
        service.require(model, { name: 'match' }, { required: false }),
      ).resolves.toBe(document);
    });

    it('returns null only in nullable mode', async () => {
      const model = {
        findOne: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(null),
        }),
      } as any;

      await expect(
        service.require(model, { name: 'missing' }, { required: false }),
      ).resolves.toBeNull();
    });

    it('throws the default not-found exception in required mode', async () => {
      const model = {
        findOne: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(null),
        }),
      } as any;

      await expect(
        service.require(
          model,
          { name: 'missing' },
          {
            notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
            params: { id: 'missing' },
          },
        ),
      ).rejects.toBeInstanceOf(NotFoundAppException);
    });

    it('uses the supplied exception factory', async () => {
      const expected = new Error('custom');
      const model = {
        findOne: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(null),
        }),
      } as any;

      await expect(
        service.require(
          model,
          {},
          {
            notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
            errorFactory: () => expected,
          },
        ),
      ).rejects.toBe(expected);
    });
  });

  describe('requireById', () => {
    it('rejects malformed ids before querying', async () => {
      const model = { findOne: jest.fn() } as any;

      await expect(
        service.requireById(model, 'invalid', {
          notFoundCode: ErrorCode.MEMBER_NOT_FOUND,
          invalidIdCode: ErrorCode.MEMBER_INVALID_ID,
        }),
      ).rejects.toBeInstanceOf(BadRequestAppException);
      expect(model.findOne).not.toHaveBeenCalled();
    });
  });
});
