import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const desktopDirectory = resolve(fileURLToPath(new URL('..', import.meta.url)));
const repositoryDirectory = resolve(desktopDirectory, '../..');
const packagePath = resolve(desktopDirectory, 'package.json');
const tauriConfigPath = resolve(
  desktopDirectory,
  'src-tauri/tauri.conf.json',
);
const cargoManifestPath = resolve(desktopDirectory, 'src-tauri/Cargo.toml');
const cargoLockPath = resolve(desktopDirectory, 'src-tauri/Cargo.lock');

const desktopPackage = JSON.parse(await readFile(packagePath, 'utf8'));
const releaseVersion = desktopPackage.version;
if (!/^\d+\.\d+\.\d+$/.test(releaseVersion)) {
  throw new Error(`Invalid desktop release version: ${releaseVersion}`);
}

const tags = execFileSync(
  'git',
  ['tag', '--list', 'v*', '--sort=-version:refname'],
  { cwd: repositoryDirectory, encoding: 'utf8' },
)
  .split(/\r?\n/)
  .filter((tag) => /^v\d+\.\d+\.\d+$/.test(tag));
const currentTag = process.env.GITHUB_REF_TYPE === 'tag'
  ? process.env.GITHUB_REF_NAME
  : undefined;

if (currentTag && currentTag !== `v${releaseVersion}`) {
  throw new Error(
    `Release tag ${currentTag} does not match desktop package version ${releaseVersion}`,
  );
}

const previousTag = tags.find((tag) => tag !== currentTag);
if (previousTag) {
  const previousVersion = previousTag.slice(1).split('.').map(Number);
  const nextVersion = releaseVersion.split('.').map(Number);
  const isNewer = nextVersion.some((part, index) => {
    for (let earlier = 0; earlier < index; earlier++) {
      if (nextVersion[earlier] !== previousVersion[earlier]) {
        return nextVersion[earlier] > previousVersion[earlier];
      }
    }
    return part > previousVersion[index];
  });
  if (!isNewer) {
    throw new Error(
      `Desktop version ${releaseVersion} must be higher than ${previousTag}`,
    );
  }
}

const tauriConfig = JSON.parse(await readFile(tauriConfigPath, 'utf8'));
tauriConfig.version = releaseVersion;
await writeFile(tauriConfigPath, `${JSON.stringify(tauriConfig, null, 2)}\n`);

const cargoManifest = await readFile(cargoManifestPath, 'utf8');
const updatedManifest = cargoManifest.replace(
  /(^\[package\][\s\S]*?^version\s*=\s*")[^"]+(")/m,
  `$1${releaseVersion}$2`,
);
if (updatedManifest === cargoManifest) {
  throw new Error('Could not find the desktop package version in Cargo.toml');
}
await writeFile(cargoManifestPath, updatedManifest);

const cargoLock = await readFile(cargoLockPath, 'utf8');
const updatedLock = cargoLock.replace(
  /(\[\[package\]\]\s*\nname = "lrc-jrs-desktop"\nversion = ")[^"]+(")/,
  `$1${releaseVersion}$2`,
);
if (updatedLock === cargoLock) {
  throw new Error('Could not find the desktop package version in Cargo.lock');
}
await writeFile(cargoLockPath, updatedLock);
