import { i18n, toast } from '@jrs/client-core';
import { REPORT_UPLOAD } from '@jrs/shared';

const CONTENT_TYPES = new Map<string, string>(
  Object.entries(REPORT_UPLOAD.TYPES),
);

/** For the `accept` attribute of a file input. */
export const REPORT_FILE_ACCEPT = [...CONTENT_TYPES.keys()]
  .map((extension) => `.${extension}`)
  .join(',');

export function getFileExtension(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() ?? '';
}

/** Adds the files the server accepts to the selection, and tells the user about the others. */
export function addReportFiles(
  selected: File[],
  added: Iterable<File>,
): File[] {
  const files = [...selected];
  const unsupported: string[] = [];
  const tooLarge: string[] = [];

  for (const file of added) {
    const type = CONTENT_TYPES.get(getFileExtension(file.name));
    if (!type) unsupported.push(file.name);
    else if (file.size > REPORT_UPLOAD.MAX_FILE_MB * 1024 * 1024)
      tooLarge.push(file.name);
    // Windows reports a CSV file as Excel, which the server refuses.
    else files.push(new File([file], file.name, { type }));
  }

  if (unsupported.length > 0)
    toast.error(
      i18n.t('drive:files.unsupported', { names: unsupported.join(', ') }),
    );
  if (tooLarge.length > 0)
    toast.error(
      i18n.t('drive:files.tooLarge', {
        names: tooLarge.join(', '),
        max: REPORT_UPLOAD.MAX_FILE_MB,
      }),
    );
  if (files.length > REPORT_UPLOAD.MAX_FILES)
    toast.error(
      i18n.t('drive:files.tooMany', { max: REPORT_UPLOAD.MAX_FILES }),
    );

  return files.slice(0, REPORT_UPLOAD.MAX_FILES);
}
