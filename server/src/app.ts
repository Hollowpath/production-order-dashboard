import express, { type Express } from 'express';
import type { Db } from './db/database.js';
import { errorHandler, notFoundHandler } from './errors.js';
import { createOrderRepository } from './orders/order.repository.js';
import { createOrderService } from './orders/order.service.js';
import { createOrdersRouter } from './orders/orders.routes.js';
import { createSalesRepository } from './sales/sales.repository.js';
import { createItemsRouter, createSalesOrdersRouter } from './sales/sales.routes.js';
import { createSalesService } from './sales/sales.service.js';

export interface AppOptions {
  /** Clock used for timestamps and the business date; injectable for tests. */
  now?: () => Date;
}

export function createApp(db: Db, options: AppOptions = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));
  app.use(
    '/api/orders',
    createOrdersRouter(createOrderService(createOrderRepository(db), options.now)),
  );
  const sales = createSalesService(createSalesRepository(db), options.now);
  app.use('/api/items', createItemsRouter(sales));
  app.use('/api/sales-orders', createSalesOrdersRouter(sales));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
