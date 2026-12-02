import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { openDatabase, type Db } from '../src/db/database.js';
import { createSalesRepository } from '../src/sales/sales.repository.js';
import { SEED_ITEMS, seedSalesIfEmpty } from '../src/sales/sales.seed.js';

let db: Db;
let api: ReturnType<typeof request>;

const fixedNow = () => new Date('2026-12-02T03:00:00.000Z');

beforeEach(() => {
  db = openDatabase(':memory:');
  seedSalesIfEmpty(db, fixedNow);
  api = request(createApp(db, { now: fixedNow }));
});

afterEach(() => {
  db.close();
});

const draftInput = { customerName: 'Test Customer', itemCode: 'AL-BRK-A12', quantity: 25 };
const newDraft = async () => (await api.post('/api/sales-orders').send(draftInput)).body;
const issued = async () => {
  const draft = await newDraft();
  await api.post(`/api/sales-orders/${draft.id}/issue`);
  return draft as { id: number; number: string };
};
const stock = (code: string) =>
  (db.prepare('SELECT on_hand FROM items WHERE code = ?').get(code) as { on_hand: number }).on_hand;

describe('item catalog search', () => {
  it('returns code, name, unit and on-hand stock, matching by code or name case-insensitively', async () => {
    const byName = await api.get('/api/items?q=gasket');
    expect(byName.status).toBe(200);
    expect(byName.body.items).toEqual([
      { code: 'RB-GSK-G7', name: 'Rubber gasket G7', unit: 'PCS', onHand: 420, makeToOrder: false },
    ]);
    const byCode = await api.get('/api/items?q=fs-');
    expect(byCode.body.items.map((i: { code: string }) => i.code)).toEqual([
      'FS-BLT-M8',
      'FS-NUT-M8',
    ]);
  });

  it('lists the catalog when the query is empty and treats % and _ literally', async () => {
    expect((await api.get('/api/items')).body.items).toHaveLength(SEED_ITEMS.length);
    expect((await api.get('/api/items?q=%25')).body.items).toEqual([]);
    expect((await api.get('/api/items?q=nothing-like-this')).body.items).toEqual([]);
  });

  it('rejects unknown query fields', async () => {
    expect((await api.get('/api/items?x=1')).status).toBe(400);
  });
});

describe('creating a draft', () => {
  it('saves a Draft with the item details and no delivery', async () => {
    const res = await api.post('/api/sales-orders').send(draftInput);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      number: expect.stringMatching(/^SO-\d{4}$/),
      customerName: 'Test Customer',
      quantity: 25,
      status: 'DRAFT',
      delivery: null,
      item: {
        code: 'AL-BRK-A12',
        name: 'Aluminium bracket A12',
        unit: 'PCS',
        onHand: 1713,
        makeToOrder: false,
      },
      createdAt: '2026-12-02T03:00:00.000Z',
    });
  });

  it.each([
    ['blank customer', { customerName: '  ' }, 'customerName'],
    ['zero quantity', { quantity: 0 }, 'quantity'],
    ['fractional quantity', { quantity: 1.5 }, 'quantity'],
    ['missing item', { itemCode: undefined }, 'itemCode'],
    ['unknown item', { itemCode: 'NOPE' }, 'itemCode'],
  ])('rejects %s with a field error', async (_name, override, field) => {
    const res = await api.post('/api/sales-orders').send({ ...draftInput, ...override });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.map((d: { field: string }) => d.field)).toContain(field);
  });

  it('rejects a second line item field and other unknown fields', async () => {
    const res = await api.post('/api/sales-orders').send({ ...draftInput, lines: [] });
    expect(res.status).toBe(400);
  });

  it('accepts a quantity above on-hand stock because stock is informational', async () => {
    const res = await api.post('/api/sales-orders').send({ ...draftInput, quantity: 99999 });
    expect(res.status).toBe(201);
  });
});

describe('lifecycle: draft, issue, delivery', () => {
  it('moves a draft to issued, then creates one linked delivery shown on the order', async () => {
    const draft = await newDraft();
    const issue = await api.post(`/api/sales-orders/${draft.id}/issue`);
    expect(issue.status).toBe(200);
    expect(issue.body).toMatchObject({ status: 'ISSUED', delivery: null });

    const delivery = await api.post(`/api/sales-orders/${draft.id}/delivery`);
    expect(delivery.status).toBe(201);
    expect(delivery.body.status).toBe('ISSUED');
    expect(delivery.body.delivery).toEqual({
      reference: expect.stringMatching(/^DLV-\d{4}$/),
      createdAt: '2026-12-02T03:00:00.000Z',
    });

    const listed = await api.get('/api/sales-orders?limit=100');
    const found = listed.body.items.find((o: { id: number }) => o.id === draft.id);
    expect(found.delivery.reference).toBe(delivery.body.delivery.reference);
  });

  it('rejects issuing twice', async () => {
    const { id } = await issued();
    const again = await api.post(`/api/sales-orders/${id}/issue`);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('INVALID_STATUS_TRANSITION');
  });

  it('rejects a delivery for a draft and creates no record', async () => {
    const draft = await newDraft();
    const res = await api.post(`/api/sales-orders/${draft.id}/delivery`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ORDER_NOT_ISSUED');
    expect(
      db.prepare('SELECT COUNT(*) AS n FROM deliveries WHERE sales_order_id = ?').get(draft.id),
    ).toEqual({ n: 0 });
  });

  it('returns 404 for unknown orders and 400 for a bad id', async () => {
    expect((await api.post('/api/sales-orders/9999/issue')).status).toBe(404);
    expect((await api.post('/api/sales-orders/9999/delivery')).status).toBe(404);
    expect((await api.post('/api/sales-orders/abc/issue')).status).toBe(400);
  });

  it('does not reserve, deduct, or ship anything: stock is unchanged by any step', async () => {
    const before = stock('AL-BRK-A12');
    const { id } = await issued();
    await api.post(`/api/sales-orders/${id}/delivery`);
    expect(stock('AL-BRK-A12')).toBe(before);
    const order = (await api.get('/api/sales-orders?limit=100')).body.items.find(
      (o: { id: number }) => o.id === id,
    );
    expect(order.item.onHand).toBe(before);
    expect(order.status).toBe('ISSUED');
  });
});

describe('duplicate delivery protection', () => {
  it('returns 409 for a second delivery request and keeps one record with the same reference', async () => {
    const { id } = await issued();
    const first = await api.post(`/api/sales-orders/${id}/delivery`);
    const second = await api.post(`/api/sales-orders/${id}/delivery`);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('DELIVERY_ALREADY_EXISTS');
    expect(second.body.error.message).toContain(first.body.delivery.reference);
    expect(
      db.prepare('SELECT COUNT(*) AS n FROM deliveries WHERE sales_order_id = ?').get(id),
    ).toEqual({ n: 1 });
  });

  it('lets only one of several concurrent requests create the record', async () => {
    const { id } = await issued();
    const results = await Promise.all(
      Array.from({ length: 5 }, () => api.post(`/api/sales-orders/${id}/delivery`)),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(4);
    expect(db.prepare('SELECT COUNT(*) AS n FROM deliveries').get()).toEqual({ n: 3 }); // 2 seeded + 1
  });

  it('is enforced by the database too: a second row for the same order is refused', async () => {
    const { id } = await issued();
    await api.post(`/api/sales-orders/${id}/delivery`);
    expect(() =>
      db.prepare("INSERT INTO deliveries (sales_order_id, created_at) VALUES (?, 'x')").run(id),
    ).toThrow(/UNIQUE/);
  });

  it('refuses a delivery row for a draft at the repository level', async () => {
    const draft = await newDraft();
    expect(createSalesRepository(db).createDelivery(draft.id, 'now')).toBe('not_issued');
    expect(createSalesRepository(db).createDelivery(9999, 'now')).toBe('missing');
  });
});

describe('listing', () => {
  it('defaults to nothing hidden, and "unfinished" excludes orders with a delivery, before paging', async () => {
    const all = await api.get('/api/sales-orders?limit=100');
    expect(all.body.pagination.total).toBe(6);
    const open = await api.get('/api/sales-orders?scope=unfinished&limit=2');
    expect(open.body.pagination).toEqual({ limit: 2, offset: 0, total: 4 });
    expect(open.body.items).toHaveLength(2);
    expect(open.body.items.every((o: { delivery: unknown }) => o.delivery === null)).toBe(true);
  });

  it('lists newest first and removes an order from unfinished once its delivery exists', async () => {
    const { id } = await issued();
    const before = await api.get('/api/sales-orders?scope=unfinished');
    expect(before.body.items[0].id).toBe(id);
    await api.post(`/api/sales-orders/${id}/delivery`);
    const after = await api.get('/api/sales-orders?scope=unfinished');
    expect(after.body.items.map((o: { id: number }) => o.id)).not.toContain(id);
    expect(after.body.pagination.total).toBe(before.body.pagination.total - 1);
  });

  it('rejects an invalid scope', async () => {
    expect((await api.get('/api/sales-orders?scope=bogus')).status).toBe(400);
  });
});

describe('sales seed', () => {
  it('shows the full workflow: two drafts, two issued, two delivered, and is idempotent', async () => {
    const all = (await api.get('/api/sales-orders?limit=100')).body.items as {
      status: string;
      delivery: unknown;
    }[];
    expect(all.filter((o) => o.status === 'DRAFT')).toHaveLength(2);
    expect(all.filter((o) => o.status === 'ISSUED' && !o.delivery)).toHaveLength(2);
    expect(all.filter((o) => o.delivery)).toHaveLength(2);
    expect(seedSalesIfEmpty(db, fixedNow)).toBe(0);
  });
});
