import { notificationMessages } from '@jrs/shared';
import type { QueryFilter } from 'mongoose';
import type { NotificationDocument } from '../../database/schemas/notification.schema';

/**
 * Notifications are stored as text keys and parameters, and the apps turn
 * them into French or English. A search therefore looks in two places: the
 * fixed words of the messages, in both languages, and the stored parameters
 * (names, titles, towns...).
 */

/** Lowercase, without accents, with one kind of apostrophe. */
const simplify = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[’`]/g, "'");

interface MessageText {
  key: string;
  /** The message without its placeholders, simplified. */
  words: string;
}

function collectMessages(
  node: unknown,
  path: string[],
  into: MessageText[],
  params: Set<string>,
): void {
  if (typeof node === 'string') {
    for (const [, name] of node.matchAll(/{{(\w+)}}/g)) params.add(name);
    into.push({
      key: `notifications:${path.join('.')}`,
      words: simplify(node.replace(/{{\w+}}/g, ' ')),
    });
    return;
  }
  if (node && typeof node === 'object') {
    for (const [part, child] of Object.entries(node)) {
      collectMessages(child, [...path, part], into, params);
    }
  }
}

const MESSAGES: MessageText[] = [];
const PARAM_NAMES = new Set<string>();
for (const messages of Object.values(notificationMessages)) {
  collectMessages(messages, [], MESSAGES, PARAM_NAMES);
}

/** Stored parameters that may hold searchable text. */
const PARAM_FIELDS = [...PARAM_NAMES].flatMap((name) => [
  `titleParams.${name}`,
  `bodyParams.${name}`,
]);

const ACCENTED: Record<string, string> = {
  a: 'aàáâãäå',
  c: 'cç',
  e: 'eèéêë',
  i: 'iìíîï',
  n: 'nñ',
  o: 'oòóôõö',
  u: 'uùúûü',
  y: 'yýÿ',
  "'": "'’",
};

/** Matches the word in stored text whatever its accents or case. */
function accentInsensitivePattern(word: string): string {
  return [...word]
    .map((char) =>
      ACCENTED[char]
        ? // Both cases: the "i" option may not fold accented letters.
          `[${ACCENTED[char]}${ACCENTED[char].toUpperCase()}]`
        : char.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&'),
    )
    .join('');
}

/** Enough for any real search; more words only slow the query down. */
const MAX_WORDS = 8;

/**
 * Every word of `q` must appear in the message or in one of its parameters.
 * Returns `null` when there is nothing to search for.
 */
export function notificationSearchFilter(
  q: string | undefined,
): QueryFilter<NotificationDocument> | null {
  const words = simplify(q ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_WORDS);
  if (words.length === 0) return null;

  return {
    $and: words.map((word) => {
      const keys = MESSAGES.filter((message) =>
        message.words.includes(word),
      ).map((message) => message.key);
      const pattern = accentInsensitivePattern(word);
      return {
        $or: [
          ...(keys.length > 0
            ? [{ titleKey: { $in: keys } }, { bodyKey: { $in: keys } }]
            : []),
          ...PARAM_FIELDS.map((field) => ({
            [field]: { $regex: pattern, $options: 'i' },
          })),
        ],
      };
    }),
  };
}
