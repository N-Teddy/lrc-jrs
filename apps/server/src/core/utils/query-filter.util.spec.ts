import { QueryFilterUtil } from './query-filter.util';

describe('QueryFilterUtil', () => {
  it('escapes regex metacharacters in searches', () => {
    const condition = QueryFilterUtil.search('Ada (PC).*', ['name']);
    expect(condition).not.toBeNull();
    const regex = (
      condition?.$or as Array<Record<string, RegExp>> | undefined
    )?.[0].name;

    expect(regex?.test('Ada (PC).*')).toBe(true);
    expect(regex?.test('Ada PCC anything')).toBe(false);
  });

  it('combines only present conditions', () => {
    expect(QueryFilterUtil.and(null, { active: true })).toEqual({
      active: true,
    });
    expect(QueryFilterUtil.and({ active: true }, { role: 'PC' })).toEqual({
      $and: [{ active: true }, { role: 'PC' }],
    });
  });

  it('supports town object ids and codes', () => {
    expect(QueryFilterUtil.townIdentifier('507f1f77bcf86cd799439011')).toEqual({
      _id: '507f1f77bcf86cd799439011',
    });
    expect(QueryFilterUtil.townIdentifier(' yde ')).toEqual({ code: 'YDE' });
  });
});
