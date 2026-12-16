import changelog from './data/changelog.json';

type Language = 'fr' | 'en';
type Translated<T> = Record<Language, T>;

interface Release {
  version: string;
  date: string;
  releaseTitle: Translated<string>;
  features: Translated<string[]>;
  fixes: Translated<string[]>;
}

/** The notes ship with the app, so an update's own notes are only known once it is installed. */
const releases: Release[] = changelog;

export const releaseVersions = releases.map((release) => release.version);

export function getReleaseNotes(version: string, language: Language) {
  const release = releases.find((entry) => entry.version === version);
  if (!release) return null;
  return {
    title: release.releaseTitle[language],
    date: release.date,
    features: release.features[language],
    fixes: release.fixes[language],
  };
}
