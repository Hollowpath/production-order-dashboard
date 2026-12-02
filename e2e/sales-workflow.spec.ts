import { expect, test } from './fixtures';

// Seeded demo data: six sales orders (SO-0001..SO-0006). Four are unfinished (two drafts, two
// issued without a delivery); SO-0001 and SO-0002 already have delivery records DLV-0001/0002.
test('draft a sales order, issue it, and see the linked delivery record', async ({ page }) => {
  await page.goto('/#/sales');

  // The list is the main screen and opens on Unfinished.
  await expect(page.getByRole('heading', { name: 'Sales orders', level: 1 })).toBeVisible();
  await expect(page.getByText('4 sales orders unfinished')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Unfinished' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // New sales order opens on demand; pick an item with the search and see its facts.
  await page.getByRole('button', { name: 'New sales order' }).click();
  const drawer = page.getByRole('dialog', { name: 'New sales order' });
  await expect(drawer).toBeVisible();
  await drawer.getByLabel('Customer').fill('Meridian Tooling');
  await drawer.getByLabel('Find an item by code or name').fill('gasket');
  await drawer.getByRole('button', { name: /RB-GSK-G7/ }).click();
  const facts = drawer
    .getByRole('list', { name: 'Selected item' })
    .or(drawer.locator('.item-facts'));
  await expect(facts).toContainText('RB-GSK-G7');
  await expect(facts).toContainText('Rubber gasket G7');
  await expect(facts).toContainText('PCS');
  await expect(facts).toContainText('420');
  await drawer.getByLabel('Quantity').fill('25');
  await drawer.getByRole('button', { name: 'Save as Draft' }).click();

  // The draft is the newest row, with an Issue action and no delivery yet.
  await expect(drawer).toBeHidden();
  const order = page.locator('[data-so="SO-0007"]');
  await expect(order).toContainText('Meridian Tooling');
  await expect(order).toContainText('Rubber gasket G7');
  await expect(
    order.getByRole('button', { name: 'Create delivery record for SO-0007' }),
  ).toHaveCount(0);

  // A delivery cannot be created from the API before the order is issued.
  const early = await page.request.post('/api/sales-orders/7/delivery');
  expect(early.status()).toBe(409);

  await order.getByRole('button', { name: 'Issue SO-0007' }).click();
  await expect(page.getByText('SO-0007 issued.')).toBeVisible();
  await expect(order.getByRole('button', { name: 'Issue SO-0007' })).toHaveCount(0);
  // The Issue button is gone; focus moves to the row's next action instead of the page.
  await expect(
    order.getByRole('button', { name: 'Create delivery record for SO-0007' }),
  ).toBeFocused();

  // Create the delivery record: the row leaves Unfinished and the count drops at once, and the
  // announcement names the order and the delivery reference.
  await order.getByRole('button', { name: 'Create delivery record for SO-0007' }).click();
  await expect(page.locator('[data-so="SO-0007"]')).toHaveCount(0);
  await expect(page.getByText('4 sales orders unfinished')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: /SO-0007/ })).toContainText(
    'Delivery record DLV-0003 created for SO-0007. Stock was not changed.',
  );
  // Focus does not fall to the page: it moves to the heading because the row is gone.
  await expect(page.getByRole('heading', { name: 'Sales orders', level: 1 })).toBeFocused();

  // A second delivery record is refused by the server and no new reference appears.
  const duplicate = await page.request.post('/api/sales-orders/7/delivery');
  expect(duplicate.status()).toBe(409);
  expect((await duplicate.json()).error.code).toBe('DELIVERY_ALREADY_EXISTS');

  // All shows the linked record, and it is still there after a reload.
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(page.getByText('7 sales orders in total')).toBeVisible();
  await expect(page.locator('[data-so="SO-0007"] .delivery-ref')).toHaveText('DLV-0003');
  await page.reload();
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(page.locator('[data-so="SO-0007"] .delivery-ref')).toHaveText('DLV-0003');
  await page.getByRole('button', { name: 'Unfinished' }).click();
  await expect(page.getByText('4 sales orders unfinished')).toBeVisible();
  await expect(page.locator('[data-so="SO-0007"]')).toHaveCount(0);

  // Stock is informational: the item still shows its original on-hand figure.
  const items = await (await page.request.get('/api/items?q=RB-GSK-G7')).json();
  expect(items.items[0].onHand).toBe(420);

  // The production queue is still its own screen.
  await page.getByRole('link', { name: 'Production queue' }).click();
  await expect(page.getByRole('heading', { name: 'Production orders', level: 1 })).toBeVisible();
});
