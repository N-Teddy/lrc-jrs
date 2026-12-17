import { expect, type Page, test } from '@playwright/test';

const townId = 'town-douala';
const invitation = {
  token: 'test-invitation',
  title: 'Youth community registration',
  town: { id: townId, name: 'Douala', code: 'DLA' },
  availableTowns: [
    { id: townId, name: 'Douala', code: 'DLA' },
    { id: 'town-yaounde', name: 'Yaoundé', code: 'YDE' },
  ],
  expiresAt: '2099-12-31T23:59:59.000Z',
  isExpired: false,
  isActive: true,
  customMessage: 'We are glad you are here.',
};
const endpoint = '**/api/public/registration/*';
const receipt = {
  success: true,
  referenceCode: 'JRS-A7B2C9',
  fullName: 'Eboa Lotin',
  memberId: 'member-test',
};
const dob = `${new Date().getFullYear() - 22}-01-12`;

async function mockInvitation(
  page: Page,
  overrides: Record<string, unknown> = {},
) {
  await page.route(endpoint, (route) =>
    route.fulfill({
      json: { success: true, data: { ...invitation, ...overrides } },
    }),
  );
}
async function start(page: Page) {
  await page.goto('/r/test-invitation');
  await page.getByRole('button', { name: 'Get started' }).click();
}
async function personal(page: Page) {
  await page.getByLabel('Full name').fill('Eboa Lotin');
  await page.getByLabel('Date of birth').fill(dob);
  await page.getByRole('radio', { name: 'Male', exact: true }).check();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
}
async function contact(page: Page) {
  await page.getByLabel('Phone number').fill('+237 671 234 567');
  await page.getByLabel('Email address').fill('Eboa.Lotin@example.com');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
}
async function reachReview(page: Page) {
  await start(page);
  await personal(page);
  await contact(page);
  await page.getByRole('button', { name: 'Review my details' }).click();
}
async function noOverflow(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}

test('submits all fields and photo with the public API contract', async ({
  page,
}) => {
  const capture = async (name: string) => {
    if (test.info().project.name === 'mobile-chromium') {
      await page.screenshot({
        path: test.info().outputPath(`${name}.png`),
        fullPage: true,
      });
    }
  };
  await mockInvitation(page);
  await page.goto('/r/test-invitation');
  await expect(page.getByRole('button', { name: 'Get started' })).toBeVisible();
  await capture('welcome');
  await page.getByRole('button', { name: 'Get started' }).click();
  await capture('personal');
  await personal(page);
  await capture('contact');
  await contact(page);
  await expect(page.getByLabel('Community town')).toHaveValue(townId);
  await page.getByLabel('Community town').selectOption('town-yaounde');
  await page.getByLabel('When did you join?').fill('2025-10');
  await page.getByLabel('A note for your leaders').fill('Happy to join.');
  await page.getByLabel('Profile photo', { exact: true }).setInputFiles({
    name: 'profile.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jK1cAAAAASUVORK5CYII=',
      'base64',
    ),
  });
  await capture('community');
  await page.getByRole('button', { name: 'Review my details' }).click();
  await expect(page.getByText('Yaoundé', { exact: true })).toBeVisible();
  await capture('review');
  let body = '';
  await page.route(endpoint, async (route) => {
    if (route.request().method() === 'POST') {
      body = route.request().postDataBuffer()?.toString() || '';
      await route.fulfill({
        status: 201,
        json: { success: true, data: receipt },
      });
    } else await route.fallback();
  });
  await page.getByRole('button', { name: 'Submit my details' }).click();
  await expect(page.getByText('JRS-A7B2C9')).toBeVisible();
  await expect(page.getByText('Awaiting leader review')).toBeVisible();
  await capture('confirmation');
  for (const value of [
    'Eboa Lotin',
    '+237671234567',
    'eboa.lotin@example.com',
    '10-2025',
    'town-yaounde',
    'Happy to join.',
    'name="avatar"',
    'filename="profile.png"',
  ])
    expect(body).toContain(value);
  expect(body).not.toContain('name="password"');
  await noOverflow(page);
});

test('requires personal details and enforces the server age range', async ({
  page,
}) => {
  await mockInvitation(page);
  await start(page);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByText('Enter your full name.')).toBeVisible();
  await expect(page.getByLabel('Full name')).toBeFocused();
  await page.getByLabel('Full name').fill('Eboa Lotin');
  await page
    .getByLabel('Date of birth')
    .fill(`${new Date().getFullYear() - 17}-01-12`);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('18–30');
  await expect(
    page.getByRole('heading', { name: 'Let’s start with you.' }),
  ).toBeVisible();
});

for (const [name, overrides] of [
  ['expired', { isExpired: true, expiresAt: '2000-01-01T00:00:00Z' }],
  ['disabled', { isActive: false }],
  ['used up', { isExpired: true }],
] as const) {
  test(`handles ${name} links`, async ({ page }) => {
    await mockInvitation(page, overrides);
    await page.goto('/r/test-invitation');
    await expect(
      page.getByRole('heading', { name: 'This link is no longer available.' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Enter another code' }).click();
    await expect(page.getByLabel('Invitation code')).toBeVisible();
  });
}

test('handles a missing invitation and supports pasted desktop links', async ({
  page,
}) => {
  await page.route(endpoint, (route) =>
    route.fulfill({
      status: 404,
      json: { errorCode: 'ERR_INTAKE_LINK_NOT_FOUND' },
    }),
  );
  // An unknown invitation is then looked up as a reservation link.
  await page.route('**/api/public/reservations/*', (route) =>
    route.fulfill({
      status: 404,
      json: { errorCode: 'ERR_RESERVATION_LINK_NOT_FOUND' },
    }),
  );
  await page.goto('/r/unknown');
  await expect(
    page.getByText('We could not find this invitation.', { exact: false }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Enter another code' }).click();
  await mockInvitation(page);
  await page
    .getByLabel('Invitation code')
    .fill('https://intake.example.com/r/test-invitation');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page).toHaveURL(/\/r\/test-invitation$/);
  await expect(page.getByRole('button', { name: 'Get started' })).toBeVisible();
});

test('recovers from invitation network failure', async ({ page }) => {
  await page.route(endpoint, (route) => route.abort('failed'));
  await page.goto('/r/test-invitation');
  await expect(
    page.getByRole('heading', { name: 'Let’s try that again.' }),
  ).toBeVisible();
  await mockInvitation(page);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Get started' })).toBeVisible();
});

test('preserves details after uncertain submission and explains pending duplicates', async ({
  page,
}) => {
  await mockInvitation(page);
  await reachReview(page);
  await page.route(endpoint, (route) =>
    route.request().method() === 'POST'
      ? route.abort('failed')
      : route.fallback(),
  );
  await page.getByRole('button', { name: 'Submit my details' }).click();
  await expect(page.getByRole('alert')).toContainText('couldn’t confirm');
  await expect(page.getByText('Eboa Lotin', { exact: true })).toBeVisible();
  await page.route(endpoint, (route) =>
    route.fulfill({
      status: 409,
      json: { errorCode: 'ERR_INTAKE_ALREADY_REVIEWED' },
    }),
  );
  await page.getByRole('button', { name: 'Submit my details' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'already awaiting review',
  );
  await expect(page.getByText('JRS-A7B2C9')).not.toBeVisible();
});

test('preserves draft through browser back and language changes', async ({
  page,
}) => {
  await mockInvitation(page);
  await start(page);
  await personal(page);
  await page.goBack();
  await expect(page.getByLabel('Full name')).toHaveValue('Eboa Lotin');
  await page.getByRole('button', { name: 'FR', exact: true }).click();
  await expect(page.getByLabel('Nom complet')).toHaveValue('Eboa Lotin');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await page.getByRole('button', { name: 'Continuer', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Restons en contact.' }),
  ).toBeVisible();
});

test('is usable at 320px with optional fields omitted', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await mockInvitation(page);
  await page.goto('/');
  await noOverflow(page);
  await page.goto('/r/test-invitation');
  await noOverflow(page);
  await page.getByRole('button', { name: 'Get started' }).click();
  await page.getByLabel('Full name').fill('Eboa Lotin');
  await page.getByLabel('Date of birth').fill(dob);
  await noOverflow(page);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Phone number').fill('671234567');
  await noOverflow(page);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await noOverflow(page);
  await page.getByRole('button', { name: 'Review my details' }).click();
  await noOverflow(page);
  await page.route(endpoint, async (route) => {
    const data = route.request().postDataBuffer()?.toString() || '';
    for (const field of [
      'email',
      'gender',
      'integrationDate',
      'intakeNote',
      'avatar',
    ])
      expect(data).not.toContain(`name="${field}"`);
    await route.fulfill({
      status: 201,
      json: { success: true, data: receipt },
    });
  });
  await page.getByRole('button', { name: 'Submit my details' }).click();
  await expect(page.getByText('JRS-A7B2C9')).toBeVisible();
});
