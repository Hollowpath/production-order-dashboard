import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { openDatabase, type Db } from '../src/db/database.js';
import { seedSalesIfEmpty } from '../src/sales/sales.seed.js';

let db: Db;
let api: ReturnType<typeof request>;

const fixedNow = () => new Date('2026-12-02T03:00:00.000Z');
const DUE = '2026-12-20';

beforeEach(() => {
  db = openDatabase(':memory:');
  seedSalesIfEmpty(db, fixedNow);
  api = request(createApp(db, { now: fixedNow }));
});

afterEach(() => {
  db.close();
});

// Seed: SO-0003 (id 3) is an issued make-to-order order: 40 PCS of Steel shaft S30, no production yet.
const MTO_ID = 3;
const produce = (id: number, body: Record<string, unknown> = { dueDate: DUE }) =>
  api.post(`/api/sales-orders/${id}/production-order`).send(body);
const deliver = (id: number) => api.post(`/api/sales-orders/${id}/delivery`);
const advance = async (productionId: number) => {
  await api.patch(`/api/orders/${productionId}`).send({ status: 'IN_PROGRESS' });
  return api.patch(`/api/orders/${productionId}`).send({ status: 'COMPLETED' });
};
const productionRows = (id: number) =>
  db.prepare('SELECT COUNT(*) AS n FROM orders WHERE source_sales_order_id = ?').get(id);

async function draftAndIssue(itemCode: string, quantity = 7) {
  const draft = await api.post('/api/sales-orders').send({ customerName: 'C', itemCode, quantity });
  await api.post(`/api/sales-orders/${draft.body.id}/issue`);
  return draft.body.id as number;
}

describe('make-to-order eligibility', () => {
  it('flags exactly one catalog item and seeds an issued order awaiting production', async () => {
    const items = (await api.get('/api/items')).body.items as {
      code: string;
      makeToOrder: boolean;
    }[];
    expect(items.filter((i) => i.makeToOrder).map((i) => i.code)).toEqual(['ST-SHF-S30']);

    const order = (await api.get('/api/sales-orders?limit=100')).body.items.find(
      (o: { id: number }) => o.id === MTO_ID,
    );
    expect(order).toMatchObject({
      number: 'SO-0003',
      status: 'ISSUED',
      delivery: null,
      production: null,
      item: { code: 'ST-SHF-S30', makeToOrder: true },
    });
  });

  it('rejects a draft make-to-order order and creates no production order', async () => {
    const id = await api
      .post('/api/sales-orders')
      .send({ customerName: 'C', itemCode: 'ST-SHF-S30', quantity: 5 });
    const res = await produce(id.body.id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ORDER_NOT_ISSUED');
    expect(productionRows(id.body.id)).toEqual({ n: 0 });
  });

  it('rejects an issued order whose item is not make-to-order', async () => {
    const id = await draftAndIssue('RB-GSK-G7');
    const res = await produce(id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_MAKE_TO_ORDER');
    expect(productionRows(id)).toEqual({ n: 0 });
  });

  it('returns 404 for an unknown order and 400 for a bad id or due date', async () => {
    expect((await produce(9999)).status).toBe(404);
    expect((await produce(Number.NaN)).status).toBe(400);
    for (const body of [{}, { dueDate: '2026-02-30' }, { dueDate: 'soon' }]) {
      const res = await produce(MTO_ID, body);
      expect(res.status).toBe(400);
      expect(res.body.error.details[0].field).toBe('dueDate');
    }
    expect(productionRows(MTO_ID)).toEqual({ n: 0 });
  });
});

describe('copied fields', () => {
  it('derives product, quantity and source on the server and starts Pending', async () => {
    const res = await produce(MTO_ID);
    expect(res.status).toBe(201);
    const pid = res.body.production.id as number;
    expect(res.body.production).toEqual({ id: pid, status: 'PENDING', dueDate: DUE });

    const created = (await api.get('/api/orders?limit=100')).body.items.find(
      (o: { id: number }) => o.id === pid,
    );
    expect(created).toMatchObject({
      productName: 'Steel shaft S30',
      quantity: 40,
      status: 'PENDING',
      dueDate: DUE,
      sourceSalesOrder: { id: MTO_ID, number: 'SO-0003' },
      createdAt: '2026-12-02T03:00:00.000Z',
    });
  });

  it('refuses caller-supplied product, quantity or source', async () => {
    for (const extra of [{ productName: 'X' }, { quantity: 1 }, { sourceSalesOrderId: 1 }]) {
      expect((await produce(MTO_ID, { dueDate: DUE, ...extra })).status).toBe(400);
    }
    expect(productionRows(MTO_ID)).toEqual({ n: 0 });
  });

  it('keeps manually created production orders working, with no source', async () => {
    const res = await api
      .post('/api/orders')
      .send({ productName: 'Manual', quantity: 3, dueDate: DUE });
    expect(res.status).toBe(201);
    expect(res.body.sourceSalesOrder).toBeNull();
    const listed = (await api.get('/api/orders?limit=100')).body.items as {
      id: number;
      sourceSalesOrder: unknown;
    }[];
    expect(listed.find((o) => o.id === res.body.id)?.sourceSalesOrder).toBeNull();
  });
});

describe('duplicate production protection', () => {
  it('returns 409 for a repeat and keeps one production order', async () => {
    const first = await produce(MTO_ID);
    const second = await produce(MTO_ID, { dueDate: '2027-01-05' });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('PRODUCTION_ALREADY_EXISTS');
    expect(second.body.error.message).toContain(`production order ${first.body.production.id}`);
    expect(productionRows(MTO_ID)).toEqual({ n: 1 });
  });

  it('lets only one of several concurrent requests create it', async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => produce(MTO_ID)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(4);
    expect(productionRows(MTO_ID)).toEqual({ n: 1 });
  });

  it('is enforced by the database: a second row with the same source is refused', async () => {
    await produce(MTO_ID);
    const insert = () =>
      db
        .prepare(
          `INSERT INTO orders (product_name, quantity, status, due_date, created_at, updated_at, source_sales_order_id)
           VALUES ('X', 1, 'PENDING', '2026-12-20', 't', 't', ?)`,
        )
        .run(MTO_ID);
    expect(insert).toThrow(/UNIQUE/);
  });

  it('allows many manual orders without a source (the index is partial)', async () => {
    for (let i = 0; i < 3; i++) {
      const res = await api
        .post('/api/orders')
        .send({ productName: `M${i}`, quantity: 1, dueDate: DUE });
      expect(res.status).toBe(201);
    }
  });
});

describe('delivery for a make-to-order order', () => {
  it('is blocked until a production order exists', async () => {
    const res = await deliver(MTO_ID);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PRODUCTION_REQUIRED');
    expect(
      db.prepare('SELECT COUNT(*) AS n FROM deliveries WHERE sales_order_id = ?').get(MTO_ID),
    ).toEqual({ n: 0 });
  });

  it('stays blocked while production is Pending or In progress, naming the blocker', async () => {
    const created = await produce(MTO_ID);
    const pid = created.body.production.id;
    const pending = await deliver(MTO_ID);
    expect(pending.status).toBe(409);
    expect(pending.body.error.code).toBe('PRODUCTION_NOT_COMPLETED');
    expect(pending.body.error.message).toContain(`production order ${pid} (Pending)`);

    await api.patch(`/api/orders/${pid}`).send({ status: 'IN_PROGRESS' });
    const running = await deliver(MTO_ID);
    expect(running.status).toBe(409);
    expect(running.body.error.message).toContain('(In progress)');
    expect(
      db.prepare('SELECT COUNT(*) AS n FROM deliveries WHERE sales_order_id = ?').get(MTO_ID),
    ).toEqual({ n: 0 });
  });

  it('succeeds once production is Completed, shows the linked status, and refuses a repeat', async () => {
    const pid = (await produce(MTO_ID)).body.production.id;
    expect((await advance(pid)).status).toBe(200);

    const res = await deliver(MTO_ID);
    expect(res.status).toBe(201);
    expect(res.body.delivery.reference).toMatch(/^DLV-\d{4}$/);
    expect(res.body.production).toMatchObject({ id: pid, status: 'COMPLETED' });
    expect((await deliver(MTO_ID)).body.error.code).toBe('DELIVERY_ALREADY_EXISTS');
  });

  it('does not touch stock: on-hand is unchanged by production or delivery', async () => {
    const pid = (await produce(MTO_ID)).body.production.id;
    await advance(pid);
    await deliver(MTO_ID);
    expect(db.prepare("SELECT on_hand FROM items WHERE code = 'ST-SHF-S30'").get()).toEqual({
      on_hand: 64,
    });
  });

  it('leaves delivery for other items exactly as before', async () => {
    const id = await draftAndIssue('RB-GSK-G7');
    expect((await deliver(id)).status).toBe(201);
  });

  it('the database statement itself refuses a blocked delivery', async () => {
    const { createSalesRepository } = await import('../src/sales/sales.repository.js');
    expect(createSalesRepository(db).createDelivery(MTO_ID, 'now')).toBe('blocked');
  });
});
