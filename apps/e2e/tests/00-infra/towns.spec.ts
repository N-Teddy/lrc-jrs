import {
  apiPath,
  expect,
  expectSuccessResponse,
  test,
} from '../../src/fixtures';

test.describe('Infra — towns (public)', () => {
  test('GET /api/towns returns the seeded towns without authentication', async ({
    api,
  }) => {
    const response = await api.get(apiPath('/towns'));
    const body = await expectSuccessResponse(response);

    const towns = body.data;
    expect(Array.isArray(towns)).toBe(true);
    expect(towns.length).toBeGreaterThanOrEqual(4);

    const codes = towns.map((town: { code: string }) => town.code);
    for (const code of ['DLA', 'EDA', 'YDE', 'BAF']) {
      expect(codes).toContain(code);
    }

    for (const town of towns) {
      expect(typeof town.id).toBe('string');
      expect(typeof town.name).toBe('string');
      expect(typeof town.code).toBe('string');
    }
  });
});
