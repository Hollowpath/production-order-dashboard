import type { Order } from './order.types.js';

/**
 * Business time zone. "Today" for urgency is the current calendar date in this zone, regardless of
 * where the server or the viewer is. Due dates are plain calendar dates and are never shifted.
 */
export const BUSINESS_TIME_ZONE = 'Asia/Kuala_Lumpur';

export type Urgency = 'overdue' | 'due_today';

const businessDateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: BUSINESS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The calendar date (YYYY-MM-DD) in the business time zone at the given instant. */
export function businessDate(now: Date): string {
  const parts = Object.fromEntries(
    businessDateFormat.formatToParts(now).map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/**
 * Open orders are Overdue when due before `today` and Due today when due on `today`.
 * Completed orders never carry an urgency. Both dates are YYYY-MM-DD, so string comparison is
 * a calendar-date comparison.
 */
export function urgencyFor(
  order: Pick<Order, 'status' | 'dueDate'>,
  today: string,
): Urgency | null {
  if (order.status === 'COMPLETED') return null;
  if (order.dueDate < today) return 'overdue';
  if (order.dueDate === today) return 'due_today';
  return null;
}
