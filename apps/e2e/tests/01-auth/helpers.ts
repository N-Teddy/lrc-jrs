import type { CapturedEmail } from '../../src/platform/channels/capture';

/** Decodes a JWT payload without verifying the signature (tests only). */
export function decodeJwtPayload(token: string): Record<string, unknown> {
  const segment = token.split('.')[1];
  if (!segment) throw new Error(`Not a JWT: ${token.slice(0, 40)}`);
  return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
}

/** Extracts the 6-digit OTP from a rendered WhatsApp message. */
export function extractOtp(text: string): string {
  const match = text.match(/\b(\d{6})\b/);
  if (!match) {
    throw new Error(`No 6-digit OTP found in message: ${text.slice(0, 300)}`);
  }
  return match[1];
}

/** Decodes a captured SMTP message into searchable text candidates. */
export function emailTextCandidates(email: CapturedEmail): string[] {
  const candidates = [email.raw];

  // Quoted-printable: unfold soft line breaks, then decode =XX escapes.
  const qp = email.raw
    .replace(/=\r?\n/g, '')
    .replace(/=([0-9A-Fa-f]{2})/g, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    );
  candidates.push(qp);

  // Base64 body: decode every base64-looking block and search inside.
  for (const block of email.raw.matchAll(
    /Content-Transfer-Encoding:\s*base64\s*\r?\n\r?\n([A-Za-z0-9+/=\r\n]+)/gi,
  )) {
    candidates.push(
      Buffer.from(block[1].replace(/\s/g, ''), 'base64').toString('utf8'),
    );
  }
  return candidates;
}

/**
 * Extracts the 6-digit OTP from a captured SMTP message. Handles plain,
 * quoted-printable and base64 bodies since nodemailer picks the transfer
 * encoding.
 */
export function extractOtpFromEmail(email: CapturedEmail): string {
  for (const candidate of emailTextCandidates(email)) {
    const match = candidate.match(/\b(\d{6})\b/);
    if (match) return match[1];
  }
  throw new Error(
    `No 6-digit OTP found in email to ${email.rcptTo.join(',')} ` +
      `(subject: ${email.subject})`,
  );
}

/** The address behind the button of a captured email. */
export function extractButtonLink(email: CapturedEmail): string {
  for (const candidate of emailTextCandidates(email)) {
    const match = candidate.match(/<a\s+href="([^"]+)"/);
    if (match) {
      return match[1].replace(/&#x3D;/gi, '=').replace(/&amp;/g, '&');
    }
  }
  throw new Error(`No link found in email (subject: ${email.subject})`);
}
