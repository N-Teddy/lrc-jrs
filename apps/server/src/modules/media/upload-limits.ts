import { AVATAR_UPLOAD, REPORT_UPLOAD } from '@jrs/shared';

export const AVATAR_UPLOAD_LIMITS = {
  fileSize: AVATAR_UPLOAD.MAX_FILE_MB * 1024 * 1024,
  files: 2,
  fields: 30,
  fieldSize: 256 * 1024,
  parts: 32,
};

export const REPORT_UPLOAD_LIMITS = {
  fileSize: REPORT_UPLOAD.MAX_FILE_MB * 1024 * 1024,
  files: REPORT_UPLOAD.MAX_FILES,
  fields: 20,
  fieldSize: 256 * 1024,
  parts: 30,
};

/**
 * Multer reads file names as latin1 unless told otherwise, which turns "é"
 * into "Ã©". Browsers send them as UTF-8.
 */
export const UPLOAD_CHARSET = { defParamCharset: 'utf8' } as const;

export const REPORT_UPLOAD_OPTIONS = {
  limits: REPORT_UPLOAD_LIMITS,
  ...UPLOAD_CHARSET,
};
