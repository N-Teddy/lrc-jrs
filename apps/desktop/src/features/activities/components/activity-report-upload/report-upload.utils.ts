import type { IDriveFolderOption } from '@jrs/client-core';
import type { IActivity } from '@jrs/shared';

// Smart folder pre-selection based on activity properties
export function pickDefaultReportFolderId(
  driveFolders: IDriveFolderOption[] | undefined,
  activity: IActivity,
): string | undefined {
  if (!driveFolders || driveFolders.length === 0) return undefined;

  const year = new Date(activity.startDate).getFullYear().toString();
  const titleLower = activity.title.toLowerCase();

  const isReunion =
    titleLower.includes('reunion') ||
    titleLower.includes('réunion') ||
    titleLower.includes('monthly');
  const isConference =
    titleLower.includes('conference') || titleLower.includes('conférence');

  let matched = driveFolders.find(
    (f) =>
      isReunion && f.path.includes('Rapport Reunions') && f.path.includes(year),
  );

  if (!matched && isConference) {
    matched = driveFolders.find(
      (f) => f.path.includes('Conference') && f.path.includes(year),
    );
  }

  if (!matched) {
    matched = driveFolders.find((f) => f.path.includes(year));
  }

  return matched ? matched.id : driveFolders[0].id;
}
