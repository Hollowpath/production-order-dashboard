import { z } from 'zod';
import { AppError, type ErrorDetail } from '../errors.js';
import { ORDER_STATUSES } from './order.types.js';

export const MAX_PRODUCT_NAME_LENGTH = 120;
export const DEFAULT_LIMIT = 50;
export const MAX_LIMIT = 100;

export function isRealCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  // Date.UTC rolls impossible dates over (e.g. Feb 30 -> Mar 2), so compare the round trip.
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export const createOrderSchema = z.strictObject({
  productName: z
    .string({ error: 'Product name must be a string.' })
    .trim()
    .min(1, 'Product name is required.')
    .max(
      MAX_PRODUCT_NAME_LENGTH,
      `Product name must be at most ${MAX_PRODUCT_NAME_LENGTH} characters.`,
    ),
  quantity: z
    .number({ error: 'Quantity must be a number.' })
    .int('Quantity must be a whole number.')
    .positive('Quantity must be greater than zero.')
    .max(Number.MAX_SAFE_INTEGER, 'Quantity is too large.'),
  // Past dates are intentionally allowed so overdue work stays representable.
  dueDate: z
    .string({ error: 'Due date must be a string in YYYY-MM-DD format.' })
    .refine(isRealCalendarDate, 'Due date must be a real calendar date in YYYY-MM-DD format.'),
});

export const updateStatusSchema = z.strictObject({
  status: z.enum(ORDER_STATUSES, {
    error: `Status must be one of: ${ORDER_STATUSES.join(', ')}.`,
  }),
});

export const orderIdSchema = z.coerce
  .number({ error: 'Order id must be a positive integer.' })
  .int('Order id must be a positive integer.')
  .positive('Order id must be a positive integer.')
  .max(Number.MAX_SAFE_INTEGER, 'Order id must be a positive integer.');

const integerQuery = (name: string) =>
  z.coerce.number({ error: `${name} must be a number.` }).int(`${name} must be a whole number.`);

export const listQuerySchema = z.strictObject({
  limit: integerQuery('limit')
    .min(1, 'limit must be at least 1.')
    .max(MAX_LIMIT, `limit must be at most ${MAX_LIMIT}.`)
    .default(DEFAULT_LIMIT),
  offset: integerQuery('offset').min(0, 'offset must be 0 or greater.').default(0),
  // Omitted: all orders (unchanged behavior). "open": Pending and In progress only.
  scope: z.enum(['open'], { error: 'scope must be "open" when provided.' }).optional(),
});

export function parseOrThrow<T>(schema: z.ZodType<T>, input: unknown, root = '(request)'): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const details: ErrorDetail[] = result.error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join('.') : root,
    message: issue.message,
  }));
  throw new AppError(400, 'VALIDATION_ERROR', 'Request validation failed.', details);
}
