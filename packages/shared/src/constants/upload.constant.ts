/** What the server accepts as a profile photo. */
export const AVATAR_UPLOAD = {
  MAX_FILE_MB: 5,
} as const;

/** What the server accepts as an activity report or Drive document. */
export const REPORT_UPLOAD = {
  MAX_FILE_MB: 20,
  MAX_FILES: 10,
  /** File extension -> content type. */
  TYPES: {
    pdf: 'application/pdf',
    csv: 'text/csv',
    txt: 'text/plain',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
  },
} as const;
