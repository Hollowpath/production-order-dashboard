export const ORDER_STATUSES = ['PENDING', 'IN_PROGRESS', 'COMPLETED'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Order {
  id: number;
  productName: string;
  quantity: number;
  status: OrderStatus;
  dueDate: string;
  createdAt: string;
  updatedAt: string;
  /** The sales order this production order was created from; null for manually created orders. */
  sourceSalesOrder: { id: number; number: string } | null;
}

export type NewOrder = Omit<Order, 'id' | 'sourceSalesOrder'>;

/** Forward-only lifecycle: each status maps to the single status it may move to. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  PENDING: 'IN_PROGRESS',
  IN_PROGRESS: 'COMPLETED',
  COMPLETED: null,
};
