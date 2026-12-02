import type { OrderStatus } from '../orders/order.types.js';

/** Production status names as shown to people, used in error messages. */
export const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'Pending',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
};
