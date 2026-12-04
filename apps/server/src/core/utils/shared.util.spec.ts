import { DateUtil, PaginationUtil } from '@jrs/shared';

describe('shared service utilities', () => {
  it('performs date arithmetic without mutating the input', () => {
    const input = new Date('2026-01-01T00:00:00.000Z');
    expect(DateUtil.addHours(input, 3).toISOString()).toBe(
      '2026-01-01T03:00:00.000Z',
    );
    expect(input.toISOString()).toBe('2026-01-01T00:00:00.000Z');
  });

  it('creates end-exclusive UTC ranges and rejects invalid dates', () => {
    expect(DateUtil.utcMonthRange(2026, 2)).toEqual({
      start: new Date('2026-02-01T00:00:00.000Z'),
      end: new Date('2026-03-01T00:00:00.000Z'),
    });
    expect(() => DateUtil.parse('not-a-date')).toThrow(RangeError);
  });

  it('normalizes pagination and caps the global limit', () => {
    expect(PaginationUtil.normalize()).toEqual({ page: 1, limit: 20, skip: 0 });
    expect(PaginationUtil.normalize({ page: '3', limit: '500' })).toEqual({
      page: 3,
      limit: 100,
      skip: 200,
    });
  });

  it('builds stable metadata for empty result sets', () => {
    expect(PaginationUtil.metadata(0, { page: 1, limit: 20 })).toEqual({
      total: 0,
      page: 1,
      limit: 20,
      totalPages: 1,
    });
  });
});
