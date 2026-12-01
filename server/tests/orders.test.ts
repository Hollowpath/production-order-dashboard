import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { openDatabase, type Db } from '../src/db/database.js';
import { seedIfEmpty } from '../src/seed.js';

let db: Db;
let api: ReturnType<typeof request>;

beforeEach(() => {
  db = openDatabase(':memory:');
  api = request(createApp(db));
});

afterEach(() => {
  db.close();
});

const validOrder = { productName: 'Steel bracket B1', quantity: 25, dueDate: '2026-06-30' };

async function createOrder(overrides: Record<string, unknown> = {}) {
  return api.post('/api/orders').send({ ...validOrder, ...overrides });
}

describe('POST /api/orders', () => {
  it('creates a PENDING order with timestamps and returns 201', async () => {
    const res = await createOrder();

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 1, ...validOrder, status: 'PENDING' });
    expect(new Date(res.body.createdAt).toISOString()).toBe(res.body.createdAt);
    expect(res.body.updatedAt).toBe(res.body.createdAt);
  });

  it('trims the product name', async () => {
    const res = await createOrder({ productName: '  Gear G5  ' });
    expect(res.status).toBe(201);
    expect(res.body.productName).toBe('Gear G5');
  });

  it('accepts a past due date so overdue work stays representable', async () => {
    const res = await createOrder({ dueDate: '2020-01-01' });
    expect(res.status).toBe(201);
    expect(res.body.dueDate).toBe('2020-01-01');
  });

  it('persists orders in the database file across reopening', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orders-test-'));
    const file = path.join(dir, 'orders.sqlite');
    try {
      const first = openDatabase(file);
      const created = await request(createApp(first)).post('/api/orders').send(validOrder);
      first.close();

      const second = openDatabase(file);
      const listed = await request(createApp(second)).get('/api/orders');
      second.close();

      expect(listed.body.items).toEqual([created.body]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it.each([
    ['zero', 0],
    ['negative', -5],
    ['fractional', 2.5],
    ['numeric string', '10'],
    ['non-numeric string', 'many'],
    ['null', null],
  ])('rejects %s quantity with field-level details', async (_label, quantity) => {
    const res = await createOrder({ quantity });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([
      expect.objectContaining({ field: 'quantity', message: expect.any(String) }),
    ]);
  });

  it.each([
    ['impossible day', '2026-02-30'],
    ['impossible month', '2026-13-01'],
    ['non-leap Feb 29', '2027-02-29'],
    ['wrong format', '30/06/2026'],
    ['timestamp', '2026-06-30T10:00:00Z'],
  ])('rejects %s as a due date', async (_label, dueDate) => {
    const res = await createOrder({ dueDate });

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([expect.objectContaining({ field: 'dueDate' })]);
  });

  it('accepts a valid leap-day due date', async () => {
    expect((await createOrder({ dueDate: '2028-02-29' })).status).toBe(201);
  });

  it.each([
    ['empty', ''],
    ['blank', '   '],
    ['too long', 'x'.repeat(121)],
  ])('rejects a %s product name', async (_label, productName) => {
    const res = await createOrder({ productName });

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([expect.objectContaining({ field: 'productName' })]);
  });

  it('rejects unknown fields, including a client-supplied status', async () => {
    const res = await createOrder({ status: 'COMPLETED' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(JSON.stringify(res.body.error.details)).toContain('status');
  });

  it('rejects malformed JSON with 400 and the standard error shape', async () => {
    const res = await api
      .post('/api/orders')
      .set('Content-Type', 'application/json')
      .send('{"productName":');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('does not store anything when validation fails', async () => {
    await createOrder({ quantity: 0 });
    const res = await api.get('/api/orders');
    expect(res.body.items).toEqual([]);
  });
});

describe('PATCH /api/orders/:id', () => {
  it('moves PENDING -> IN_PROGRESS -> COMPLETED and persists each step', async () => {
    const created = (await createOrder()).body;

    const started = await api.patch(`/api/orders/${created.id}`).send({ status: 'IN_PROGRESS' });
    expect(started.status).toBe(200);
    expect(started.body).toMatchObject({ id: created.id, status: 'IN_PROGRESS' });
    expect(started.body.createdAt).toBe(created.createdAt);

    const completed = await api.patch(`/api/orders/${created.id}`).send({ status: 'COMPLETED' });
    expect(completed.status).toBe(200);
    expect(completed.body.status).toBe('COMPLETED');

    const listed = await api.get('/api/orders');
    expect(listed.body.items[0].status).toBe('COMPLETED');
  });

  it('returns 409 for a repeated transition and leaves the order unchanged', async () => {
    const { id } = (await createOrder()).body;
    await api.patch(`/api/orders/${id}`).send({ status: 'IN_PROGRESS' });

    const repeat = await api.patch(`/api/orders/${id}`).send({ status: 'IN_PROGRESS' });

    expect(repeat.status).toBe(409);
    expect(repeat.body.error.code).toBe('INVALID_STATUS_TRANSITION');
    const listed = await api.get('/api/orders');
    expect(listed.body.items[0].status).toBe('IN_PROGRESS');
  });

  it.each([
    ['skipping a step', 'PENDING', 'COMPLETED'],
    ['moving backwards', 'IN_PROGRESS', 'PENDING'],
    ['setting the current status', 'PENDING', 'PENDING'],
  ])('returns 409 when %s', async (_label, from, to) => {
    const { id } = (await createOrder()).body;
    if (from === 'IN_PROGRESS') await api.patch(`/api/orders/${id}`).send({ status: from });

    const res = await api.patch(`/api/orders/${id}`).send({ status: to });

    expect(res.status).toBe(409);
  });

  it('treats COMPLETED as terminal', async () => {
    const { id } = (await createOrder()).body;
    await api.patch(`/api/orders/${id}`).send({ status: 'IN_PROGRESS' });
    await api.patch(`/api/orders/${id}`).send({ status: 'COMPLETED' });

    for (const status of ['PENDING', 'IN_PROGRESS', 'COMPLETED']) {
      const res = await api.patch(`/api/orders/${id}`).send({ status });
      expect(res.status).toBe(409);
    }
  });

  it('returns 404 for an unknown order', async () => {
    const res = await api.patch('/api/orders/999').send({ status: 'IN_PROGRESS' });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ORDER_NOT_FOUND');
  });

  it.each(['abc', '0', '-1', '1.5'])('returns 400 for invalid id %s', async (id) => {
    const res = await api.patch(`/api/orders/${id}`).send({ status: 'IN_PROGRESS' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('id');
  });

  it.each([
    ['invalid status value', { status: 'DONE' }],
    ['missing status', {}],
    ['unknown field', { status: 'IN_PROGRESS', quantity: 3 }],
  ])('returns 400 for %s', async (_label, body) => {
    const { id } = (await createOrder()).body;
    const res = await api.patch(`/api/orders/${id}`).send(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/orders', () => {
  it('returns an empty page with pagination metadata', async () => {
    const res = await api.get('/api/orders');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], pagination: { limit: 50, offset: 0, total: 0 } });
  });

  it('orders by due date, then id', async () => {
    await createOrder({ productName: 'Late', dueDate: '2026-09-01' });
    await createOrder({ productName: 'Early A', dueDate: '2026-03-01' });
    await createOrder({ productName: 'Early B', dueDate: '2026-03-01' });

    const res = await api.get('/api/orders');

    expect(res.body.items.map((o: { productName: string }) => o.productName)).toEqual([
      'Early A',
      'Early B',
      'Late',
    ]);
  });

  it('paginates with limit and offset', async () => {
    for (let day = 1; day <= 5; day++) {
      await createOrder({ productName: `Order ${day}`, dueDate: `2026-05-0${day}` });
    }

    const res = await api.get('/api/orders?limit=2&offset=2');

    expect(res.body.pagination).toEqual({ limit: 2, offset: 2, total: 5 });
    expect(res.body.items.map((o: { productName: string }) => o.productName)).toEqual([
      'Order 3',
      'Order 4',
    ]);
  });

  it.each(['limit=0', 'limit=101', 'limit=abc', 'limit=1.5', 'offset=-1', 'offset=x', 'page=2'])(
    'rejects invalid query %s',
    async (query) => {
      const res = await api.get(`/api/orders?${query}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    },
  );

  it('accepts the maximum limit', async () => {
    expect((await api.get('/api/orders?limit=100')).status).toBe(200);
  });
});

describe('error handling', () => {
  it('returns the standard shape for unknown routes', async () => {
    const res = await api.get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('returns a safe 500 without leaking internals', async () => {
    db.exec('DROP TABLE orders');
    const originalError = console.error;
    console.error = () => {};
    try {
      const res = await api.get('/api/orders');

      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' },
      });
    } finally {
      console.error = originalError;
    }
  });
});

describe('database constraints', () => {
  const insert = (quantity: number, status: string) =>
    db
      .prepare(
        `INSERT INTO orders (product_name, quantity, status, due_date, created_at, updated_at)
         VALUES ('X', ?, ?, '2026-01-01', 't', 't')`,
      )
      .run(quantity, status);

  it('rejects non-positive quantity and unknown status at the database level', () => {
    expect(() => insert(0, 'PENDING')).toThrow();
    expect(() => insert(-1, 'PENDING')).toThrow();
    expect(() => insert(1, 'SHIPPED')).toThrow();
    expect(() => insert(1, 'PENDING')).not.toThrow();
  });
});

describe('seed data', () => {
  it('is deterministic and only applied to an empty database', async () => {
    expect(seedIfEmpty(db)).toBe(8);
    expect(seedIfEmpty(db)).toBe(0);

    const res = await api.get('/api/orders');
    expect(res.body.pagination.total).toBe(8);
    expect(res.body.items[0]).toMatchObject({
      id: 1,
      productName: 'Aluminium bracket A12',
      dueDate: '2026-01-09',
      status: 'COMPLETED',
    });
    const dueDates = res.body.items.map((o: { dueDate: string }) => o.dueDate);
    expect(dueDates).toEqual([...dueDates].sort());
  });
});
