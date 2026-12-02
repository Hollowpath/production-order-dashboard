import { describe, expect, it } from 'vitest';
import { BUSINESS_TIME_ZONE, businessDate, urgencyFor } from '../src/orders/urgency.js';

describe('businessDate (Asia/Kuala_Lumpur, UTC+8)', () => {
  it('documents the business time zone', () => {
    expect(BUSINESS_TIME_ZONE).toBe('Asia/Kuala_Lumpur');
  });

  it.each([
    ['one millisecond before local midnight', '2026-12-01T15:59:59.999Z', '2026-12-01'],
    ['local midnight', '2026-12-01T16:00:00.000Z', '2026-12-02'],
    ['local morning, still the previous UTC day', '2026-12-01T20:00:00.000Z', '2026-12-02'],
    ['a UTC date that is already tomorrow locally', '2026-12-31T16:00:00.000Z', '2027-01-01'],
  ])('%s', (_label, instant, expected) => {
    expect(businessDate(new Date(instant))).toBe(expected);
  });
});

describe('urgencyFor', () => {
  const today = '2026-12-02';

  it.each([
    ['PENDING', '2026-12-01', 'overdue'],
    ['IN_PROGRESS', '2026-01-01', 'overdue'],
    ['PENDING', '2026-12-02', 'due_today'],
    ['IN_PROGRESS', '2026-12-02', 'due_today'],
    ['PENDING', '2026-12-03', null],
    ['IN_PROGRESS', '2027-06-01', null],
  ] as const)('%s due %s is %s', (status, dueDate, expected) => {
    expect(urgencyFor({ status, dueDate }, today)).toBe(expected);
  });

  it.each(['2026-01-01', '2026-12-02', '2026-12-03'])(
    'never labels a completed order (due %s)',
    (dueDate) => {
      expect(urgencyFor({ status: 'COMPLETED', dueDate }, today)).toBeNull();
    },
  );

  it('flips from due today to overdue exactly at business midnight', () => {
    const order = { status: 'PENDING', dueDate: '2026-12-01' } as const;
    expect(urgencyFor(order, businessDate(new Date('2026-12-01T15:59:59.999Z')))).toBe('due_today');
    expect(urgencyFor(order, businessDate(new Date('2026-12-01T16:00:00.000Z')))).toBe('overdue');
  });
});
