import { expect, test } from './fixtures';

test.use({ viewport: { width: 390, height: 844 } });

// At 390 px the navigation is a row above the screen. It must size to its content even when the
// screen below is short (an empty list or a failed load), instead of stretching to fill the viewport.
const screens = [
  {
    name: 'Production',
    hash: '#/production',
    listApi: '**/api/orders*',
    row: 'tbody tr',
    count: '.range',
  },
  {
    name: 'Sales',
    hash: '#/sales',
    listApi: '**/api/sales-orders*',
    row: '.so-card',
    count: '.sales-head p.muted',
  },
] as const;

for (const screen of screens) {
  test(`${screen.name}: compact nav, no count before the first load, count kept after a failed refresh`, async ({
    page,
  }) => {
    const navHeight = () =>
      page.locator('nav.rail').evaluate((el) => el.getBoundingClientRect().height);
    const failLists = (fail: boolean) =>
      page.route(screen.listApi, (route) =>
        route.request().method() === 'GET' && fail ? route.abort('failed') : route.continue(),
      );

    // First load fails: no count, Try again is there, and the nav stays compact.
    await failLists(true);
    await page.goto(`/${screen.hash}`);
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(page.locator(screen.count)).toHaveCount(0);
    expect(await navHeight()).toBeLessThan(70);

    // Recover with Try again: the count appears and rows load.
    await page.unroute(screen.listApi);
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.locator(screen.row).first()).toBeVisible();
    const rows = await page.locator(screen.row).count();
    const count = await page.locator(screen.count).textContent();
    expect(count).toMatch(/\d/);

    // A later refresh fails: the last loaded rows and count stay on screen.
    await failLists(true);
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(page.locator(screen.row)).toHaveCount(rows);
    await expect(page.locator(screen.count)).toHaveText(count as string);
    expect(await navHeight()).toBeLessThan(70);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(
      false,
    );

    // A successful empty response still shows zero, with the nav compact.
    await page.unroute(screen.listApi);
    await page.route(screen.listApi, (route) =>
      route.request().method() === 'GET'
        ? route.fulfill({
            contentType: 'application/json',
            body: JSON.stringify({ items: [], pagination: { limit: 50, offset: 0, total: 0 } }),
          })
        : route.continue(),
    );
    await page.reload();
    await expect(page.locator(screen.count)).toContainText(/^0 /);
    expect(await navHeight()).toBeLessThan(70);
  });
}
