import { readFile } from 'node:fs/promises';
import { basename, extname } from 'node:path';

export interface MultipartFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
};

/** Build a multipart file payload from an in-memory buffer. */
export function bufferFile(
  filename: string,
  content: Buffer | string,
  mimeType?: string,
): MultipartFile {
  const buffer = Buffer.isBuffer(content) ? content : Buffer.from(content);
  return {
    name: filename,
    mimeType:
      mimeType ??
      MIME_BY_EXT[extname(filename).toLowerCase()] ??
      'application/octet-stream',
    buffer,
  };
}

/** Build a multipart file payload from a path on disk. */
export async function fileFromPath(
  filePath: string,
  fieldName?: string,
): Promise<MultipartFile & { fieldName?: string }> {
  const buffer = await readFile(filePath);
  const filename = basename(filePath);
  return {
    name: filename,
    mimeType:
      MIME_BY_EXT[extname(filename).toLowerCase()] ??
      'application/octet-stream',
    buffer,
    fieldName,
  };
}

/** Tiny valid 1x1 transparent PNG for avatar/upload tests. */
export const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
