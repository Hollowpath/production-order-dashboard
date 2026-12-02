import { Router } from 'express';
import { orderIdSchema, parseOrThrow } from '../orders/order.schemas.js';
import {
  createProductionOrderSchema,
  createSalesOrderSchema,
  itemSearchQuerySchema,
  salesListQuerySchema,
} from './sales.schemas.js';
import type { SalesService } from './sales.service.js';

export function createItemsRouter(service: SalesService): Router {
  const router = Router();
  router.get('/', (req, res) => {
    const { q } = parseOrThrow(itemSearchQuerySchema, req.query);
    res.status(200).json(service.searchItems(q));
  });
  return router;
}

export function createSalesOrdersRouter(service: SalesService): Router {
  const router = Router();

  router.get('/', (req, res) => {
    const { limit, offset, scope } = parseOrThrow(salesListQuerySchema, req.query);
    res.status(200).json(service.list(limit, offset, scope));
  });

  router.post('/', (req, res) => {
    res.status(201).json(service.createDraft(parseOrThrow(createSalesOrderSchema, req.body)));
  });

  router.post('/:id/issue', (req, res) => {
    res.status(200).json(service.issue(parseOrThrow(orderIdSchema, req.params.id, 'id')));
  });

  router.post('/:id/production-order', (req, res) => {
    const id = parseOrThrow(orderIdSchema, req.params.id, 'id');
    const { dueDate } = parseOrThrow(createProductionOrderSchema, req.body);
    res.status(201).json(service.createProductionOrder(id, dueDate));
  });

  router.post('/:id/delivery', (req, res) => {
    res.status(201).json(service.createDelivery(parseOrThrow(orderIdSchema, req.params.id, 'id')));
  });

  return router;
}
