import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { openDatabase, type Db } from '../src/db/database.js';
import { seedIfEmpty } from '../src/seed.js';

let db: Db;

beforeEach(() => {
  db = openDatabase(':memory:');
});

afterEach(() => {
  db.close();
});

// 11:00 on 2 Dec 2026 in Asia/Kuala_Lumpur (UTC+8).
const midMorning = () => new Date('2026-12-02T03:00:00.000Z');

const appAt = (now: () => Date) => request(createApp(db, { now }));

async function addOrder(
  api: ReturnType<typeof request>,
  productName: string,
  dueDate: string,
  finalStatus: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' = 'PENDING',
) {
  const created = await api.post('/api/orders').send({ productName, quantity: 1, dueDate });
  const id = created.body.id as number;
  if (finalStatus !== 'PENDING')
    await api.patch(`/api/orders/${id}`).send({ status: 'IN_PROGRESS' });
  if (finalStatus === 'COMPLETED')
    await api.patch(`/api/orders/${id}`).send({ status: 'COMPLETED' });
  return id;
}

const names = (body: { items: { productName: string }[] }) =>
  body.items.map((item) => item.productName);

describe('GET /api/orders?scope=open', () => {
  it('returns only Pending and In progress orders, ordered by due date then id, with the open total', async () => {
    const api = appAt(midMorning);
    await addOrder(api, 'Done early', '2026-01-05', 'COMPLETED');
    await addOrder(api, 'Late pending', '2026-09-01');
    await addOrder(api, 'Early in progress', '2026-03-01', 'IN_PROGRESS');
    await addOrder(api, 'Tie A', '2026-05-01');
    await addOrder(api, 'Tie B', '2026-05-01', 'IN_PROGRESS');
    await addOrder(api, 'Done late', '2026-12-01', 'COMPLETED');

    const res = await api.get('/api/orders?scope=open');

    expect(res.status).toBe(200);
    expect(names(res.body)).toEqual(['Early in progress', 'Tie A', 'Tie B', 'Late pending']);
    expect(res.body.items.map((o: { status: string }) => o.status)).toEqual([
      'IN_PROGRESS',
      'PENDING',
      'IN_PROGRESS',
      'PENDING',
    ]);
    expect(res.body.pagination).toEqual({ limit: 50, offset: 0, total: 4 });
  });

  it('filters before paging, so pages and totals describe the open queue only', async () => {
    const api = appAt(midMorning);
    await addOrder(api, 'Done 1', '2026-01-01', 'COMPLETED');
    await addOrder(api, 'Open 1', '2026-02-01');
    await addOrder(api, 'Done 2', '2026-03-01', 'COMPLETED');
    await addOrder(api, 'Open 2', '2026-04-01');
    await addOrder(api, 'Open 3', '2026-05-01', 'IN_PROGRESS');
    await addOrder(api, 'Open 4', '2026-06-01');

    const first = await api.get('/api/orders?scope=open&limit=2&offset=0');
    const second = await api.get('/api/orders?scope=open&limit=2&offset=2');
    const beyond = await api.get('/api/orders?scope=open&limit=2&offset=4');

    expect(names(first.body)).toEqual(['Open 1', 'Open 2']);
    expect(first.body.pagination).toEqual({ limit: 2, offset: 0, total: 4 });
    expect(names(second.body)).toEqual(['Open 3', 'Open 4']);
    expect(second.body.pagination.total).toBe(4);
    expect(beyond.body.items).toEqual([]);
    expect(beyond.body.pagination).toEqual({ limit: 2, offset: 4, total: 4 });
  });

  it('drops an order from the open queue once it is completed', async () => {
    const api = appAt(midMorning);
    const id = await addOrder(api, 'Soon done', '2026-02-01', 'IN_PROGRESS');
    expect((await api.get('/api/orders?scope=open')).body.pagination.total).toBe(1);

    await api.patch(`/api/orders/${id}`).send({ status: 'COMPLETED' });

    const res = await api.get('/api/orders?scope=open');
    expect(res.body.items).toEqual([]);
    expect(res.body.pagination.total).toBe(0);
  });

  it.each(['scope=all', 'scope=', 'scope=closed', 'scope=open&scope=open'])(
    'rejects invalid query %s',
    async (query) => {
      const res = await appAt(midMorning).get(`/api/orders?${query}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toEqual([expect.objectContaining({ field: 'scope' })]);
    },
  );
});

describe('GET /api/orders without scope (backward compatibility)', () => {
  it('still returns every order, completed included, in due-date then id order with the full total', async () => {
    const api = appAt(midMorning);
    await addOrder(api, 'Done', '2026-01-05', 'COMPLETED');
    await addOrder(api, 'Open late', '2026-09-01');
    await addOrder(api, 'Open early', '2026-03-01');

    const res = await api.get('/api/orders');

    expect(res.status).toBe(200);
    expect(names(res.body)).toEqual(['Done', 'Open early', 'Open late']);
    expect(res.body.pagination).toEqual({ limit: 50, offset: 0, total: 3 });
    expect(Object.keys(res.body).sort()).toEqual(['items', 'pagination']);
    expect(res.body.items[0]).toMatchObject({
      id: 1,
      productName: 'Done',
      quantity: 1,
      status: 'COMPLETED',
      dueDate: '2026-01-05',
    });
  });

  it('keeps paging over all orders and differs from the open total on seed data', async () => {
    seedIfEmpty(db);
    const api = appAt(midMorning);

    const all = await api.get('/api/orders?limit=3&offset=3');
    const open = await api.get('/api/orders?scope=open');

    expect(all.body.pagination).toEqual({ limit: 3, offset: 3, total: 8 });
    expect(all.body.items).toHaveLength(3);
    expect(open.body.pagination.total).toBe(6);
  });
});

describe('urgency in API responses (business date in Asia/Kuala_Lumpur)', () => {
  const lastSecondOfDay = () => new Date('2026-12-01T15:59:59.000Z'); // 23:59:59 on 1 Dec in KL
  const firstSecondOfNextDay = () => new Date('2026-12-01T16:00:00.000Z'); // 00:00:00 on 2 Dec in KL

  it('treats the last second of the business day as still due today, and the next second as overdue', async () => {
    const before = appAt(lastSecondOfDay);
    const id = await addOrder(before, 'Boundary order', '2026-12-01');
    await addOrder(before, 'Tomorrow order', '2026-12-02');

    const atEnd = await before.get('/api/orders?scope=open');
    expect(atEnd.body.items.map((o: { urgency: string | null }) => o.urgency)).toEqual([
      'due_today',
      null,
    ]);

    const after = appAt(firstSecondOfNextDay);
    const atStart = await after.get('/api/orders?scope=open');
    expect(atStart.body.items.map((o: { urgency: string | null }) => o.urgency)).toEqual([
      'overdue',
      'due_today',
    ]);
    expect(atStart.body.items[0].id).toBe(id);
  });

  it('never labels completed orders, and keeps the stored due date unshifted', async () => {
    const api = appAt(firstSecondOfNextDay);
    const id = await addOrder(api, 'Old and done', '2026-11-01', 'IN_PROGRESS');

    const open = await api.get('/api/orders?scope=open');
    expect(open.body.items[0]).toMatchObject({ dueDate: '2026-11-01', urgency: 'overdue' });

    const completed = await api.patch(`/api/orders/${id}`).send({ status: 'COMPLETED' });
    expect(completed.status).toBe(200);
    expect(completed.body).toMatchObject({
      status: 'COMPLETED',
      dueDate: '2026-11-01',
      urgency: null,
    });

    const all = await api.get('/api/orders');
    expect(all.body.items[0]).toMatchObject({ status: 'COMPLETED', urgency: null });
  });

  it('includes urgency on created and updated orders', async () => {
    const api = appAt(midMorning);

    const created = await api.post('/api/orders').send({
      productName: 'Already late',
      quantity: 2,
      dueDate: '2026-12-01',
    });
    expect(created.body.urgency).toBe('overdue');

    const started = await api
      .patch(`/api/orders/${created.body.id}`)
      .send({ status: 'IN_PROGRESS' });
    expect(started.body.urgency).toBe('overdue');
  });
});
