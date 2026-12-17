const COMMON_PASSWORDS = [
  'password',
  'password1',
  'password123',
  'passw0rd',
  'qwerty',
  'qwerty123',
  'letmein',
  'welcome',
  'welcome1',
  'admin',
  'administrator',
  'changeme',
  'iloveyou',
  'trustno1',
  'monkey',
  'dragon',
  'football',
  'baseball',
  'sunshine',
  'princess',
  'master',
  'login',
  'abc123',
  'correcthorsebatterystaple',
];

const normalize = (value: string): string =>
  value
    .toLowerCase()
    .replace(/@/g, 'a')
    .replace(/[0]/g, 'o')
    .replace(/[1!]/g, 'i')
    .replace(/[3]/g, 'e')
    .replace(/[$5]/g, 's')
    .replace(/[^a-z0-9]/g, '');

const MIN_DIGIT_RUN = 8;

const isDigit = (code: number): boolean => code >= 48 && code <= 57;

/** Whether eight or more digits in a row go up or down by one, as 12345678. */
function hasDigitRun(value: string): boolean {
  let up = 1;
  let down = 1;
  for (let i = 1; i < value.length; i++) {
    const previous = value.charCodeAt(i - 1);
    const current = value.charCodeAt(i);
    const digits = isDigit(previous) && isDigit(current);
    up = digits && current === previous + 1 ? up + 1 : 1;
    down = digits && current === previous - 1 ? down + 1 : 1;
    if (up >= MIN_DIGIT_RUN || down >= MIN_DIGIT_RUN) return true;
  }
  return false;
}

/**
 * The one password rule of the server and the apps. Sequences are looked for
 * in what was typed, before 1, 3 and 0 are read as letters.
 */
export function isStrongPassword(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 8) return false;
  const normalized = normalize(value);
  const alphanumeric = value.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (/^\d+$/.test(alphanumeric)) return false;
  if (
    [normalized, alphanumeric].some((candidate) =>
      COMMON_PASSWORDS.some(
        (common) =>
          candidate === common ||
          (candidate.startsWith(common) &&
            /^\d{1,8}$/.test(candidate.slice(common.length))),
      ),
    )
  ) {
    return false;
  }
  if (
    [normalized, alphanumeric].some((candidate) =>
      /^(.)\1{7,}$/.test(candidate),
    )
  ) {
    return false;
  }
  if (hasDigitRun(alphanumeric)) return false;
  if (
    /(?:abcdefghijklmnopqrstuvwxyz|qwertyuiop)/.test(alphanumeric) ||
    /(?:abcdefghijklmnopqrstuvwxyz|qwertyuiop)/.test(normalized)
  ) {
    return false;
  }
  return true;
}
