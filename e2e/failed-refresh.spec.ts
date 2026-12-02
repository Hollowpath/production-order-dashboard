import { expect, test } from './fixtures';

// Seeded demo data: Order 5 is "Nylon bushing N15", In progress and due today, so it is in Open.
test('a successful completion stands when the follow-up list refresh fails', async ({ page }) => {
  let patchRequests = 0;
  let failNextListRequest = false;
  const listRequests: string[] = [];

  await page.route('**/api/orders**', async (route) => {
    const request = route.request();
    if (request.method() === 'PATCH') {
      patchRequests += 1;
      failNextListRequest = true; // fail only the list request that follows the completion
      await route.continue();
    } else if (request.method() === 'GET') {
      listRequests.push(new URL(request.url()).search);
      if (failNextListRequest) {
        failNextListRequest = false;
        await route.abort('failed');
      } else {
        await route.continue();
      }
    } else {
      await route.continue();
    }
  });

  const orderRow = page.getByRole('row', { name: /Nylon bushing N15/ });
  const range = (text: string) => page.locator('.range').filter({ hasText: text });
  const refreshError = page.getByRole('alert').filter({ hasText: 'Could not reach the server' });

  // Open lists the six unfinished seeded orders, including the In progress one.
  await page.goto('/#/production');
  await expect(range('Showing 1–6 of 6 open orders')).toBeVisible();
  await expect(orderRow.getByText('In progress')).toBeVisible();

  // Complete it while the next list request fails: the PATCH must still succeed.
  const patchResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'PATCH' && response.url().endsWith('/api/orders/5'),
  );
  await orderRow.getByRole('button', { name: /Complete order/ }).click();
  expect((await patchResponse).status()).toBe(200);

  // The completed row leaves Open, the count drops, and the refresh error is shown.
  await expect(orderRow).toHaveCount(0);
  await expect(range('Showing 1–5 of 5 open orders')).toBeVisible();
  await expect(page.getByText(/Order 5 completed and removed from the open queue/)).toBeVisible();
  await expect(refreshError).toBeVisible();

  // Try again re-requests the list, recovers, and does not repeat the completion.
  await page.getByRole('button', { name: 'Try again' }).click();
  // Wait for the retry to finish: the dashboard announces the successful refresh.
  await expect(
    page.getByText('Queue refreshed. Order 5 is complete and no longer open.'),
  ).toBeVisible();
  await expect(refreshError).toHaveCount(0);
  await expect(range('Showing 1–5 of 5 open orders')).toBeVisible();
  await expect(orderRow).toHaveCount(0);
  expect(patchRequests).toBe(1);

  // All still lists the order, now Completed and with nothing left to do.
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(range('Showing 1–8 of 8')).toBeVisible();
  await expect(orderRow.getByText('Completed')).toBeVisible();
  await expect(orderRow.getByRole('button')).toHaveCount(0);

  // Initial load, the failed refresh, the retry of the same page, then All: and one PATCH only.
  expect(listRequests).toEqual([
    '?offset=0&scope=open',
    '?offset=0&scope=open',
    '?offset=0&scope=open',
    '?offset=0',
  ]);
  expect(patchRequests).toBe(1);
});
