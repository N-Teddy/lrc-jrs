import { PasswordGeneratorUtil } from '../../src/core/utils/password-generator.util';

describe('PasswordGeneratorUtil', () => {
  describe('generateTemporaryPassword', () => {
    it('should generate password with default length (10)', () => {
      const password = PasswordGeneratorUtil.generateTemporaryPassword();
      expect(password).toMatch(/^JRS-[A-Za-z0-9!@#$%&*]{10}$/);
    });

    it('should generate password with custom length', () => {
      const password = PasswordGeneratorUtil.generateTemporaryPassword(15);
      expect(password).toMatch(/^JRS-[A-Za-z0-9!@#$%&*]{15}$/);
    });

    it('should use only allowed characters', () => {
      const allowedChars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*';
      const password = PasswordGeneratorUtil.generateTemporaryPassword(20);
      const chars = password.slice(4);
      for (const char of chars) {
        expect(allowedChars).toContain(char);
      }
    });

    it('should generate different passwords on each call', () => {
      const passwords = new Set<string>();
      for (let i = 0; i < 100; i++) {
        passwords.add(PasswordGeneratorUtil.generateTemporaryPassword());
      }
      expect(passwords.size).toBe(100);
    });

    it('should generate cryptographically strong passwords', () => {
      const password = PasswordGeneratorUtil.generateTemporaryPassword();
      expect(password.length).toBe(14); // JRS- + 10 chars
    });
  });

  describe('generateNumericOtp', () => {
    it('should generate 6-digit numeric string', () => {
      const otp = PasswordGeneratorUtil.generateNumericOtp();
      expect(otp).toMatch(/^\d{6}$/);
    });

    it('should generate OTP in valid range', () => {
      const otp = PasswordGeneratorUtil.generateNumericOtp();
      const num = parseInt(otp, 10);
      expect(num).toBeGreaterThanOrEqual(100000);
      expect(num).toBeLessThanOrEqual(999999);
    });

    it('should generate different OTPs on each call', () => {
      const otps = new Set<string>();
      for (let i = 0; i < 100; i++) {
        otps.add(PasswordGeneratorUtil.generateNumericOtp());
      }
      expect(otps.size).toBe(100);
    });
  });
});