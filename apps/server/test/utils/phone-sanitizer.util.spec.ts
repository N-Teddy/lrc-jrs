import { PhoneSanitizer } from '../../src/core/utils/phone-sanitizer.util';

describe('PhoneSanitizer', () => {
  describe('toInternationalDigits', () => {
    it('should normalize +237 format with spaces', () => {
      expect(PhoneSanitizer.toInternationalDigits('+237 693 08 71 59')).toBe('237693087159');
    });

    it('should normalize 9-digit Cameroonian numbers starting with 6', () => {
      expect(PhoneSanitizer.toInternationalDigits('693087159')).toBe('237693087159');
    });

    it('should normalize 9-digit Cameroonian numbers starting with 2', () => {
      expect(PhoneSanitizer.toInternationalDigits('293087159')).toBe('237293087159');
    });

    it('should strip leading 00', () => {
      expect(PhoneSanitizer.toInternationalDigits('00237693087159')).toBe('237693087159');
    });

    it('should remove all non-digits', () => {
      expect(PhoneSanitizer.toInternationalDigits('+237-693-08-71-59')).toBe('237693087159');
    });

    it('should return empty string for empty input', () => {
      expect(PhoneSanitizer.toInternationalDigits('')).toBe('');
    });

    it('should return empty string for undefined input', () => {
      expect(PhoneSanitizer.toInternationalDigits(undefined as any)).toBe('');
    });

    it('should handle numbers already in international format', () => {
      expect(PhoneSanitizer.toInternationalDigits('237693087159')).toBe('237693087159');
    });

    it('should not modify 10+ digit numbers that do not match Cameroonian pattern', () => {
      expect(PhoneSanitizer.toInternationalDigits('1234567890')).toBe('1234567890');
    });
  });

  describe('maskPhoneNumber', () => {
    it('should mask middle digits of international format', () => {
      expect(PhoneSanitizer.maskPhoneNumber('237693087159')).toBe('237••••••159');
    });

    it('should mask +237 format input', () => {
      expect(PhoneSanitizer.maskPhoneNumber('+237 693 08 71 59')).toBe('237••••••159');
    });

    it('should return short numbers as-is', () => {
      expect(PhoneSanitizer.maskPhoneNumber('123456')).toBe('123456');
    });

    it('should return empty for empty input', () => {
      expect(PhoneSanitizer.maskPhoneNumber('')).toBe('');
    });
  });
});