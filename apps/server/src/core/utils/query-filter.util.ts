import { Types } from 'mongoose';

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
