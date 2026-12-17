import { Types } from 'mongoose';
import { normalizeName } from './normalize-name.util';

export type QueryCondition = Record<string, unknown>;

export class QueryFilterUtil {
  static escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  static search(
    value: string | undefined,
    fields: string[],
  ): QueryCondition | null {
    const term = value?.trim();
    if (!term) return null;
    const regex = new RegExp(this.escapeRegex(term), 'i');
    return { $or: fields.map((field) => ({ [field]: regex })) };
  }

  /**
   * Finds people by name, email or phone. A name matches without accents or
   * capitals (on `searchName`); a phone matches whether the term starts
   * with 237, 00237 or +237 or not, and may hold spaces.
   */
  static personSearch(
    value: string | undefined,
    extraFields: string[] = [],
  ): QueryCondition | null {
    const term = value?.trim();
    if (!term) return null;
    const text = new RegExp(QueryFilterUtil.escapeRegex(term), 'i');
    const conditions: QueryCondition[] = [
      {
        searchName: new RegExp(
          QueryFilterUtil.escapeRegex(normalizeName(term)),
          'i',
        ),
      },
      ...['fullName', 'email', 'phoneNumber', ...extraFields].map((field) => ({
        [field]: text,
      })),
    ];
    const written = term.replace(/[\s.()-]/g, '');
    if (/^\+?\d+$/.test(written)) {
      const local = written.replace(/^(\+|00)?237/, '');
      if (local.length >= 3) {
        conditions.push({
          phoneNumber: new RegExp(QueryFilterUtil.escapeRegex(local)),
        });
      }
    }
    return { $or: conditions };
  }

  static and(
    ...conditions: Array<QueryCondition | null | undefined>
  ): QueryCondition {
    const present = conditions.filter(
      (condition): condition is QueryCondition => Boolean(condition),
    );
    if (present.length === 0) return {};
    if (present.length === 1) return present[0];
    return { $and: present };
  }

  static townIdentifier(identifier: unknown): QueryCondition {
    const value = String(identifier ?? '').trim();
    return Types.ObjectId.isValid(value) && value.length === 24
      ? { _id: value }
      : { code: value.toUpperCase() };
  }

  static dateRange(field: string, start: Date, end: Date): QueryCondition {
    return { [field]: { $gte: start, $lt: end } };
  }
}
