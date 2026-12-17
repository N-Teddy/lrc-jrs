import * as path from 'node:path';

/**
 * The folder of uploaded images: UPLOAD_DIR when set, else `uploads` in the
 * working folder. The server serves it at /uploads and saves images into it.
 */
export function resolveUploadDir(media: { uploadDir: string | null }): string {
  return media.uploadDir
    ? path.resolve(media.uploadDir)
    : path.join(process.cwd(), 'uploads');
}
