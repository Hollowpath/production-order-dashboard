import express, { type Express } from 'express';
import type { Db } from './db/database.js';
import { errorHandler, notFoundHandler } from './errors.js';
import { createOrderRepository } from './orders/order.repository.js';
import { createOrderService } from './orders/order.service.js';
import { createOrdersRouter } from './orders/orders.routes.js';

export function createApp(db: Db): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));
  app.use('/api/orders', createOrdersRouter(createOrderService(createOrderRepository(db))));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
