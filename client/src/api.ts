export type OrderStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';

/** Derived by the API from the due date and the business date; null when there is none. */
export type Urgency = 'overdue' | 'due_today';

export type OrderView = 'open' | 'all';

export interface Order {
  id: number;
  productName: string;
  quantity: number;
  status: OrderStatus;
  dueDate: string;
  urgency: Urgency | null;
  createdAt: string;
  updatedAt: string;
  /** The sales order this production order was created from; null for manually created orders. */
  sourceSalesOrder: { id: number; number: string } | null;
}

export interface Pagination {
  limit: number;
  offset: number;
  total: number;
}

export interface OrderPage {
  items: Order[];
  pagination: Pagination;
}

export interface NewOrderInput {
  productName: string;
  quantity: number | undefined;
  dueDate: string;
}

export interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: FieldError[] = [],
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: { method: string; body?: unknown }): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: init?.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(init?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Please try again.');
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (body as { error?: Partial<ApiError> } | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'UNKNOWN_ERROR',
      error?.message ?? `The request failed (HTTP ${response.status}).`,
      error?.details ?? [],
    );
  }
  return body as T;
}

export function listOrders(offset: number, view: OrderView): Promise<OrderPage> {
  const scope = view === 'open' ? '&scope=open' : '';
  return request<OrderPage>(`/api/orders?offset=${offset}${scope}`);
}

export function createOrder(input: NewOrderInput): Promise<Order> {
  return request<Order>('/api/orders', { method: 'POST', body: input });
}

export function updateOrderStatus(id: number, status: OrderStatus): Promise<Order> {
  return request<Order>(`/api/orders/${id}`, { method: 'PATCH', body: { status } });
}

export type SalesOrderStatus = 'DRAFT' | 'ISSUED';
export type SalesScope = 'unfinished' | 'all';

export interface Item {
  code: string;
  name: string;
  unit: string;
  /** Informational only: sales orders and delivery records never reserve or deduct it. */
  onHand: number;
  /** Make-to-order items need their production order Completed before delivery. */
  makeToOrder: boolean;
}

export interface SalesOrder {
  id: number;
  number: string;
  customerName: string;
  item: Item;
  quantity: number;
  status: SalesOrderStatus;
  delivery: { reference: string; createdAt: string } | null;
  /** The production order created from this sales order, if any. */
  production: { id: number; status: OrderStatus; dueDate: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface SalesOrderPage {
  items: SalesOrder[];
  pagination: Pagination;
}

export interface NewSalesOrderInput {
  customerName: string;
  itemCode: string;
  quantity: number | undefined;
}

export function searchItems(query: string): Promise<{ items: Item[] }> {
  return request(`/api/items?q=${encodeURIComponent(query)}`);
}

export function listSalesOrders(scope: SalesScope): Promise<SalesOrderPage> {
  return request(`/api/sales-orders${scope === 'unfinished' ? '?scope=unfinished' : ''}`);
}

export function createSalesOrder(input: NewSalesOrderInput): Promise<SalesOrder> {
  return request('/api/sales-orders', { method: 'POST', body: input });
}

export function issueSalesOrder(id: number): Promise<SalesOrder> {
  return request(`/api/sales-orders/${id}/issue`, { method: 'POST' });
}

export function createProductionOrder(id: number, dueDate: string): Promise<SalesOrder> {
  return request(`/api/sales-orders/${id}/production-order`, { method: 'POST', body: { dueDate } });
}

export function createDeliveryRecord(id: number): Promise<SalesOrder> {
  return request(`/api/sales-orders/${id}/delivery`, { method: 'POST' });
}
