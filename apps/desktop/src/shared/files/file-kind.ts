import { getFileExtension } from './report-files';

export type FileKind = 'PDF' | 'TXT' | 'SHEET' | 'IMAGE' | 'OTHER';

const KIND_BY_EXTENSION: Record<string, FileKind> = {
  pdf: 'PDF',
  txt: 'TXT',
  xls: 'SHEET',
  xlsx: 'SHEET',
  csv: 'SHEET',
  jpg: 'IMAGE',
  jpeg: 'IMAGE',
  png: 'IMAGE',
  gif: 'IMAGE',
  webp: 'IMAGE',
};

/** From the file's type when known, else from its extension. */
export function getFileKind(filename: string, mimeType?: string): FileKind {
  if (mimeType === 'application/pdf') return 'PDF';
  if (mimeType?.startsWith('image/')) return 'IMAGE';
  if (mimeType === 'text/plain') return 'TXT';
  return KIND_BY_EXTENSION[getFileExtension(filename)] ?? 'OTHER';
}
