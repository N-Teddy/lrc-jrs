const fs = require('fs');
const path = require('path');

const localesDir = path.join(__dirname, '../src/i18n/locales');
const bundles = [
  ['fr.json', 'en.json', 'Main i18n bundle'],
  ['notifications.fr.json', 'notifications.en.json', 'Notifications bundle'],
  ['errors.fr.json', 'errors.en.json', 'Errors bundle'],
  ['success.fr.json', 'success.en.json', 'Success bundle'],
];

function getKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...getKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

let hasErrors = false;

for (const [frFile, enFile, label] of bundles) {
  const fr = JSON.parse(fs.readFileSync(path.join(localesDir, frFile), 'utf8'));
  const en = JSON.parse(fs.readFileSync(path.join(localesDir, enFile), 'utf8'));

  const frKeys = new Set(getKeys(fr));
  const enKeys = new Set(getKeys(en));

  const missingInEn = [...frKeys].filter((k) => !enKeys.has(k)).sort();
  const missingInFr = [...enKeys].filter((k) => !frKeys.has(k)).sort();

  if (missingInEn.length > 0 || missingInFr.length > 0) {
    hasErrors = true;
    console.error(
      `\x1b[31m[i18n COMPILE ERROR]\x1b[0m Translation key mismatch in ${label}:`,
    );
    if (missingInEn.length > 0) {
      console.error(`  Missing in English (${enFile}):`, missingInEn);
    }
    if (missingInFr.length > 0) {
      console.error(`  Missing in French (${frFile}):`, missingInFr);
    }
  }
}

// Every key written in the apps must exist: i18next would otherwise show its
// English fallback, or the key itself.
const repoDir = path.join(__dirname, '../../..');
const sourceDirs = [
  'apps/desktop/src',
  'apps/mobile/src',
  'packages/client-core/src',
];
const readFrench = (file) =>
  JSON.parse(fs.readFileSync(path.join(localesDir, file), 'utf8'));
const { notifications: _ignored, ...mainBundle } = readFrench('fr.json');
const namespaces = {
  ...mainBundle,
  errors: readFrench('errors.fr.json'),
  success: readFrench('success.fr.json'),
  notifications: readFrench('notifications.fr.json'),
};

function hasText(namespace, key) {
  let node = namespaces[namespace];
  const parts = key.split('.');
  const last = parts.pop();
  for (const part of parts) node = node?.[part];
  return Boolean(node) && (last in node || `${last}_other` in node);
}

/** `start` is the text before the first `${` of a built key. */
function hasGroup(namespace, start) {
  let node = namespaces[namespace];
  const parts = start.split('.');
  const last = parts.pop();
  for (const part of parts) node = node?.[part];
  return Boolean(node) && Object.keys(node).some((key) => key.startsWith(last));
}

function findSourceFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { recursive: true })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => path.join(dir, file));
}

const names = Object.keys(namespaces).join('|');
const fullKey = new RegExp(`(['"\`])(${names}):([\\w.-]+)(\\1|\\$\\{)`, 'g');
const shortKey = /\bt\(\s*'([\w-]+(?:\.[\w-]+)*)'/g;

for (const file of sourceDirs.flatMap((dir) =>
  findSourceFiles(path.join(repoDir, dir)),
)) {
  const source = fs.readFileSync(file, 'utf8');
  const missing = new Set();
  for (const [, , namespace, key, end] of source.matchAll(fullKey)) {
    const exists =
      end === '${' ? hasGroup(namespace, key) : hasText(namespace, key);
    if (!exists) missing.add(`${namespace}:${key}`);
  }
  for (const [, key] of source.matchAll(shortKey)) {
    if (!Object.keys(namespaces).some((name) => hasText(name, key))) {
      missing.add(key);
    }
  }
  if (missing.size > 0) {
    hasErrors = true;
    console.error(
      `\x1b[31m[i18n COMPILE ERROR]\x1b[0m Unknown keys in ${path.relative(repoDir, file)}:`,
      [...missing],
    );
  }
}

if (hasErrors) {
  console.error(
    '\x1b[31m[i18n FAILURE] Every text needs the same key in French and English, and every key used in the apps must exist.\x1b[0m',
  );
  process.exit(1);
} else {
  console.log(
    '\x1b[32m[i18n OK] French and English have the same keys, and every key used in the apps exists.\x1b[0m',
  );
}
