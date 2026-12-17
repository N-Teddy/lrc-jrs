import {
  apiPath,
  expect,
  expectSuccessResponse,
  loginAs,
  requireTownByCode,
  test,
} from '../../src/fixtures';
import { createMember } from './helpers';

test.describe('Users — search members by name and phone', () => {
  test('a name matches without accents or capitals, a phone with or without 237', async ({
    api,
    auth,
    users,
  }) => {
    const ap = await loginAs(auth, 'ap');
    const eda = await requireTownByCode(api, 'EDA');
    const suffix = Date.now().toString(36);
    const local = `69${String(Math.floor(1_000_000 + Math.random() * 8_999_999))}`;
    const member = await createMember(users, ap.accessToken, {
      homeTownId: eda.id,
      fullName: `Éloïse Ngô ${suffix}`,
      phoneNumber: local,
    });

    const found = async (search: string) => {
      const body = await expectSuccessResponse(
        await users.list(ap.accessToken, { townId: eda.id, search }),
      );
      return (body.data.items as Array<{ id: string }>).some(
        (item) => item.id === member.id,
      );
    };

    for (const search of [
      `eloise ngo ${suffix}`,
      `ÉLOÏSE`,
      `Eloise`,
      `ngô ${suffix}`,
      local,
      `+237 ${local.slice(0, 3)} ${local.slice(3)}`,
      `00237${local}`,
      `237${local}`,
      local.slice(2, 7),
    ]) {
      expect(await found(search), `search "${search}"`).toBe(true);
    }
    expect(await found(`zz-${suffix}-nobody`)).toBe(false);
    // Regex characters are searched as text.
    expect(await found('.*')).toBe(false);

    // The global search finds them the same way.
    const global = await api.get(
      apiPath(
        `/search?q=${encodeURIComponent(`ELOISE ngo ${suffix}`)}&townId=${eda.id}`,
      ),
      { headers: { Authorization: `Bearer ${ap.accessToken}` } },
    );
    const globalBody = await expectSuccessResponse(global);
    const members = (
      globalBody.data.groups as Array<{
        type: string;
        results: Array<{ id: string }>;
      }>
    ).find((group) => group.type === 'MEMBER');
    expect(members?.results.some((result) => result.id === member.id)).toBe(
      true,
    );

    // A renamed member is found under the new name.
    await expectSuccessResponse(
      await users.update(ap.accessToken, member.id, {
        fullName: `Hélène Mbappé ${suffix}`,
      }),
    );
    expect(await found(`helene mbappe ${suffix}`)).toBe(true);
  });
});
