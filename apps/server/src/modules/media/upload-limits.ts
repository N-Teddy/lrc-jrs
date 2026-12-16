import { REPORT_UPLOAD } from '@jrs/shared';

export const AVATAR_UPLOAD_LIMITS = {
  fileSize: 2 * 1024 * 1024,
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
