import { expect, test } from './fixtures';

// Fresh seed (see e2e/fixtures.ts): SO-0003 is an issued make-to-order sales order for 40 PCS of
// Steel shaft S30 (Tanjung Pump Works) that still needs its production order. The production order
// id and delivery reference are read from the page rather than hard-coded.
test('sales demand becomes production work, and delivery waits for it to be Completed', async ({
  page,
}) => {
  const rail = page.getByRole('navigation', { name: 'Screens' });

  // Production is the default screen.
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Production orders', level: 1 })).toBeVisible();
  await rail.getByRole('link', { name: 'Sales orders' }).click();

  // The make-to-order order is waiting for production and offers no delivery yet.
  const sale = page.locator('[data-so="SO-0003"]');
  await expect(sale).toContainText('Make to order · no production order yet');
  await expect(sale).toContainText('Delivery waits for production');
  await expect(sale.getByRole('button', { name: /Create delivery record/ })).toHaveCount(0);
  const tooEarly = await page.request.post('/api/sales-orders/3/delivery');
  expect(tooEarly.status()).toBe(409);
  expect((await tooEarly.json()).error.code).toBe('PRODUCTION_REQUIRED');

  // Creating it asks for a due date (and says so when it is missing).
  await sale.getByRole('button', { name: 'Create production order for SO-0003' }).click();
  await sale.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(sale.getByRole('alert')).toContainText('Choose a due date');
  await sale.getByLabel('Production due date').fill('2030-01-15');
  await sale.getByRole('button', { name: 'Create', exact: true }).click();

  // The linked, Pending production order is shown on the sales order; delivery is blocked.
  const created = page.getByText(/Production order \d+ created for SO-0003/);
  await expect(created).toContainText('Steel shaft S30, 40 PCS, due 2030-01-15');
  const productionId = /Production order (\d+) created/.exec(
    (await created.textContent()) ?? '',
  )?.[1];
  expect(productionId).toBeTruthy();
  await expect(sale).toContainText(`Production order ${productionId}`);
  await expect(sale).toContainText('Pending');
  await expect(sale).toContainText('15 Jan 2030');
  await expect(sale.getByText('Waiting for production')).toBeVisible();
  await expect(
    sale.getByRole('button', { name: /Create (production order|delivery)/ }),
  ).toHaveCount(0);

  // Repeating the action is refused by the server, and delivery is still blocked.
  const repeat = await page.request.post('/api/sales-orders/3/production-order', {
    data: { dueDate: '2030-02-01' },
  });
  expect(repeat.status()).toBe(409);
  expect((await repeat.json()).error.code).toBe('PRODUCTION_ALREADY_EXISTS');
  const stillEarly = await page.request.post('/api/sales-orders/3/delivery');
  expect(stillEarly.status()).toBe(409);
  expect((await stillEarly.json()).error.code).toBe('PRODUCTION_NOT_COMPLETED');

  // In Production, the new order carries the product, quantity and source from the sale.
  await rail.getByRole('link', { name: 'Production queue' }).click();
  const work = page.getByRole('row').filter({ hasText: 'From sales order SO-0003' });
  await expect(work).toHaveCount(1);
  await expect(work).toContainText('Steel shaft S30');
  await expect(work).toContainText('40');
  await expect(work).toContainText('Pending');
  await expect(work.getByRole('rowheader')).toHaveText(productionId as string);

  // Manually created production orders are unaffected: the seeded ones show no source.
  await expect(page.getByRole('row', { name: /Rubber gasket G7/ })).not.toContainText('From sales');

  // Finish the linked work.
  await work.getByRole('button', { name: /Start order/ }).click();
  await expect(work).toContainText('In progress');
  await work.getByRole('button', { name: /Complete order/ }).click();
  await expect(work).toHaveCount(0);
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(work).toContainText('Completed');

  // Back in Sales, delivery is now allowed.
  await rail.getByRole('link', { name: 'Sales orders' }).click();
  await expect(sale).toContainText('Completed');
  await expect(sale).not.toContainText('Delivery waits');
  await sale.getByRole('button', { name: 'Create delivery record for SO-0003' }).click();

  // The row leaves Unfinished, the announcement names the order and reference, and All links them.
  await expect(page.locator('[data-so="SO-0003"]')).toHaveCount(0);
  const announcement = page.getByText(/Delivery record DLV-\d{4} created for SO-0003/);
  await expect(announcement).toBeVisible();
  const reference = /DLV-\d{4}/.exec((await announcement.textContent()) ?? '')?.[0];
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(sale.locator('.delivery-ref')).toHaveText(reference as string);
  await expect(sale).toContainText('Completed');

  // Stock stays informational.
  const items = await (await page.request.get('/api/items?q=ST-SHF-S30')).json();
  expect(items.items[0].onHand).toBe(64);
});
