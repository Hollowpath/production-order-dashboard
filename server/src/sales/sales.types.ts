import type { OrderStatus } from '../orders/order.types.js';

export const SALES_ORDER_STATUSES = ['DRAFT', 'ISSUED'] as const;
export type SalesOrderStatus = (typeof SALES_ORDER_STATUSES)[number];

export interface Item {
  code: string;
  name: string;
  unit: string;
  /** Informational only: sales orders and delivery records never reserve or deduct it. */
  onHand: number;
  /** Make-to-order items need a production order to be Completed before delivery. */
  makeToOrder: boolean;
}

export interface DeliveryRecord {
  /** Display reference derived from the record id, e.g. DLV-0003. */
  reference: string;
  createdAt: string;
}

/** A sales order as returned by the API, joined with its item and its delivery record (if any). */
export interface SalesOrder {
  id: number;
  /** Display number derived from the id, e.g. SO-0007. */
  number: string;
  customerName: string;
  item: Item;
  quantity: number;
  status: SalesOrderStatus;
  delivery: DeliveryRecord | null;
  /** The production order created from this sales order, if any. */
  production: { id: number; status: OrderStatus; dueDate: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface NewSalesOrder {
  customerName: string;
  itemCode: string;
  quantity: number;
  createdAt: string;
}

export type SalesScope = 'unfinished' | undefined;

export const salesOrderNumber = (id: number): string => `SO-${String(id).padStart(4, '0')}`;
export const deliveryReference = (id: number): string => `DLV-${String(id).padStart(4, '0')}`;
