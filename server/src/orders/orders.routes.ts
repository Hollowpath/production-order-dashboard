import { Router } from 'express';
import type { OrderService } from './order.service.js';
import {
  createOrderSchema,
  listQuerySchema,
  orderIdSchema,
  parseOrThrow,
  updateStatusSchema,
} from './order.schemas.js';

export function createOrdersRouter(service: OrderService): Router {
  const router = Router();

  router.get('/', (req, res) => {
    const { limit, offset, scope } = parseOrThrow(listQuerySchema, req.query);
    res.status(200).json(service.list(limit, offset, scope));
  });

  router.post('/', (req, res) => {
    const input = parseOrThrow(createOrderSchema, req.body);
    res.status(201).json(service.create(input));
  });

  router.patch('/:id', (req, res) => {
    const id = parseOrThrow(orderIdSchema, req.params.id, 'id');
    const { status } = parseOrThrow(updateStatusSchema, req.body);
    res.status(200).json(service.transition(id, status));
  });

  return router;
}
