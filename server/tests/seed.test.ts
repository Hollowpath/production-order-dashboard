import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { openDatabase, type Db } from '../src/db/database.js';
import { addDays, seedIfEmpty } from '../src/seed.js';

let db: Db;

beforeEach(() => {
  db = openDatabase(':memory:');
});

afterEach(() => {
  db.close();
});

// 11:00 on 2 Dec 2026 in Asia/Kuala_Lumpur (UTC+8).
const fixedNow = () => new Date('2026-12-02T03:00:00.000Z');
const TODAY = '2026-12-02';

interface ListedOrder {
  id: number;
  productName: string;
  status: string;
  dueDate: string;
  urgency: string | null;
  createdAt: string;
}

const listAll = async (now: () => Date = fixedNow) => {
  const res = await request(createApp(db, { now })).get('/api/orders?limit=100');
  return res.body.items as ListedOrder[];
};

describe('seedIfEmpty with a fixed clock', () => {
  it('inserts eight orders covering overdue, due today, later, and completed work', async () => {
    expect(seedIfEmpty(db, fixedNow)).toBe(8);

    const items = await listAll();
    expect(items).toHaveLength(8);

    const completed = items.filter((o) => o.status === 'COMPLETED');
    const open = items.filter((o) => o.status !== 'COMPLETED');
    expect(completed).toHaveLength(2);
    expect(open).toHaveLength(6);

    expect(open.filter((o) => o.urgency === 'overdue')).toHaveLength(2);
    expect(open.filter((o) => o.urgency === 'due_today')).toHaveLength(2);
    expect(open.filter((o) => o.urgency === null)).toHaveLength(2);
    expect(open.filter((o) => o.urgency === null).every((o) => o.dueDate > TODAY)).toBe(true);
    // Completed orders keep a past due date but are never labelled.
    expect(completed.every((o) => o.urgency === null && o.dueDate < TODAY)).toBe(true);
  });

  it('dates the open orders relative to the business date', async () => {
    seedIfEmpty(db, fixedNow);
    const open = (await listAll()).filter((o) => o.status !== 'COMPLETED');

    expect(open.map((o) => o.dueDate)).toEqual([
      addDays(TODAY, -6),
      addDays(TODAY, -3),
      TODAY,
      TODAY,
      addDays(TODAY, 4),
      addDays(TODAY, 12),
    ]);
  });

  it('starts the Open queue with an overdue Pending order, ready to advance', async () => {
    seedIfEmpty(db, fixedNow);

    const res = await request(createApp(db, { now: fixedNow })).get('/api/orders?scope=open');

    expect(res.body.pagination.total).toBe(6);
    expect(res.body.items[0]).toMatchObject({
      productName: 'Rubber gasket G7',
      status: 'PENDING',
      urgency: 'overdue',
    });
  });

  it('follows the Kuala Lumpur business date, not the UTC date, across midnight', async () => {
    const lastSecond = () => new Date('2026-12-01T15:59:59.000Z'); // 23:59:59 on 1 Dec in KL
    const firstSecond = () => new Date('2026-12-01T16:00:00.000Z'); // 00:00:00 on 2 Dec in KL
    const dueTodayDates = async (now: () => Date) => {
      const database = openDatabase(':memory:');
      try {
        seedIfEmpty(database, now);
        const res = await request(createApp(database, { now })).get('/api/orders?limit=100');
        return (res.body.items as ListedOrder[])
          .filter((o) => o.urgency === 'due_today')
          .map((o) => o.dueDate);
      } finally {
        database.close();
      }
    };

    expect(await dueTodayDates(lastSecond)).toEqual(['2026-12-01', '2026-12-01']);
    expect(await dueTodayDates(firstSecond)).toEqual(['2026-12-02', '2026-12-02']);
  });

  it('never creates timestamps in the future', async () => {
    seedIfEmpty(db, fixedNow);
    const items = await listAll();
    expect(items.every((o) => new Date(o.createdAt) <= fixedNow())).toBe(true);
  });

  it('is deterministic: the same clock produces the same rows', async () => {
    seedIfEmpty(db, fixedNow);
    const first = await listAll();

    const other = openDatabase(':memory:');
    try {
      seedIfEmpty(other, fixedNow);
      const res = await request(createApp(other, { now: fixedNow })).get('/api/orders?limit=100');
      expect(res.body.items).toEqual(first);
    } finally {
      other.close();
    }
  });
});

describe('seedIfEmpty on a database that already has data', () => {
  it('returns 0 and leaves existing orders and later changes untouched', async () => {
    expect(seedIfEmpty(db, fixedNow)).toBe(8);
    const api = request(createApp(db, { now: fixedNow }));
    await api.patch('/api/orders/2').send({ status: 'IN_PROGRESS' });
    const before = await listAll();

    const nextWeek = () => new Date('2026-12-09T03:00:00.000Z');
    expect(seedIfEmpty(db, nextWeek)).toBe(0);

    const after = await listAll();
    expect(after).toEqual(before);
    expect(after).toHaveLength(8);
    expect(after.find((o) => o.id === 2)).toMatchObject({ status: 'IN_PROGRESS' });
  });

  it('does not seed a database that holds a single user-created order', async () => {
    const created = await request(createApp(db, { now: fixedNow }))
      .post('/api/orders')
      .send({ productName: 'Existing order', quantity: 1, dueDate: '2026-12-03' });
    expect(created.status).toBe(201);

    expect(seedIfEmpty(db, fixedNow)).toBe(0);
    expect(await listAll()).toHaveLength(1);
  });
});

describe('addDays', () => {
  it.each([
    ['2026-12-02', 0, '2026-12-02'],
    ['2026-12-02', -6, '2026-11-26'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2027-03-01', -1, '2027-02-28'],
    ['2028-03-01', -1, '2028-02-29'],
  ])('%s %i days is %s', (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });
});
