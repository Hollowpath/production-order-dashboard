import { z } from 'zod';
import { DEFAULT_LIMIT, MAX_LIMIT, isRealCalendarDate } from '../orders/order.schemas.js';

export const createSalesOrderSchema = z.strictObject({
  customerName: z
    .string({ error: 'Customer name must be a string.' })
    .trim()
    .min(1, 'Customer name is required.')
    .max(120, 'Customer name must be at most 120 characters.'),
  itemCode: z
    .string({ error: 'Choose an item.' })
    .trim()
    .min(1, 'Choose an item.')
    .max(30, 'Item code must be at most 30 characters.'),
  quantity: z
    .number({ error: 'Quantity must be a number.' })
    .int('Quantity must be a whole number.')
    .positive('Quantity must be greater than zero.')
    .max(Number.MAX_SAFE_INTEGER, 'Quantity is too large.'),
});

// Only the due date comes from the caller; product, quantity and source are derived on the server.
export const createProductionOrderSchema = z.strictObject({
  dueDate: z
    .string({ error: 'Due date must be a string in YYYY-MM-DD format.' })
    .refine(isRealCalendarDate, 'Due date must be a real calendar date in YYYY-MM-DD format.'),
});

const integerQuery = (name: string) =>
  z.coerce.number({ error: `${name} must be a number.` }).int(`${name} must be a whole number.`);

export const salesListQuerySchema = z.strictObject({
  limit: integerQuery('limit')
    .min(1, 'limit must be at least 1.')
    .max(MAX_LIMIT, `limit must be at most ${MAX_LIMIT}.`)
    .default(DEFAULT_LIMIT),
  offset: integerQuery('offset').min(0, 'offset must be 0 or greater.').default(0),
  // Omitted: all sales orders. "unfinished": orders without a delivery record.
  scope: z.enum(['unfinished'], { error: 'scope must be "unfinished" when provided.' }).optional(),
});

export const itemSearchQuerySchema = z.strictObject({
  q: z
    .string({ error: 'q must be a string.' })
    .trim()
    .max(60, 'q must be at most 60 characters.')
    .default(''),
});
