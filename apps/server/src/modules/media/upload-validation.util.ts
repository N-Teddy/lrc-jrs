import { ErrorCode } from '@jrs/shared';
import { BadRequestAppException } from '../../core/exceptions/app.exception';

const IMAGE_SIGNATURES: Record<string, (content: Buffer) => boolean> = {
  'image/jpeg': (content) =>
    content.length >= 3 &&
    content[0] === 0xff &&
    content[1] === 0xd8 &&
    content[2] === 0xff,
  'image/png': (content) =>
    content.length >= 8 &&
    content
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  'image/gif': (content) =>
    content.length >= 6 &&
    ['GIF87a', 'GIF89a'].includes(content.toString('ascii', 0, 6)),
  'image/webp': (content) =>
    content.length >= 12 &&
    content.toString('ascii', 0, 4) === 'RIFF' &&
    content.toString('ascii', 8, 12) === 'WEBP',
};

const REPORT_SIGNATURES: Record<string, (content: Buffer) => boolean> = {
  ...IMAGE_SIGNATURES,
  'application/pdf': (content) =>
    content.subarray(0, 5).toString('ascii') === '%PDF-',
  'text/plain': isSafeText,
  'text/csv': isSafeText,
};

function isSafeText(content: Buffer): boolean {
  if (!content.length || content.includes(0)) return false;
  const text = content.toString('utf8');
  return (
    !text.includes('\ufffd') &&
    !/^\s*<(?:!doctype\s+html|html|svg|script)\b/i.test(text)
  );
}

function requireSignature(
  content: Buffer,
  mimeType: string,
  signatures: Record<string, (content: Buffer) => boolean>,
): void {
  if (!content?.length) {
    throw new BadRequestAppException(ErrorCode.FILE_EMPTY);
  }
  if (!signatures[mimeType]?.(content)) {
    throw new BadRequestAppException(ErrorCode.FILE_TYPE_NOT_ALLOWED);
  }
}

export function validateAvatarUpload(content: Buffer, mimeType: string): void {
  requireSignature(content, mimeType, IMAGE_SIGNATURES);
}

export function validateReportUpload(content: Buffer, mimeType: string): void {
  requireSignature(content, mimeType, REPORT_SIGNATURES);
}
