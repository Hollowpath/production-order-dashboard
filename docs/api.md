# API summary

All data is synthetic. The API binds to `127.0.0.1` only.

All errors use one shape: `{ "error": { "code": "...", "message": "...", "details": [{ "field": "...", "message": "..." }] } }`. `details` appears only for field-level validation failures. Unexpected errors return a generic `INTERNAL_ERROR` message with no stack trace or database detail. Unknown request fields (body or query) are rejected with `400`. Request bodies over 10 kB return `413`, and unknown routes return `404`.

### Error codes

| Status | `error.code`                      | When                                                                             |
| ------ | --------------------------------- | -------------------------------------------------------------------------------- |
| `400`  | `VALIDATION_ERROR`                | A body, query, or id failed validation; `details` names each field               |
| `400`  | `INVALID_JSON`                    | The request body is not valid JSON                                               |
| `404`  | `ORDER_NOT_FOUND`                 | No production order has that id                                                  |
| `404`  | `SALES_ORDER_NOT_FOUND`           | No sales order has that id                                                       |
| `404`  | `NOT_FOUND`                       | Unknown route                                                                    |
| `409`  | `INVALID_STATUS_TRANSITION`       | A production status change that is not the next step, or issuing an issued order |
| `409`  | `STATUS_CONFLICT`                 | The record changed between the check and the write; retry                        |
| `409`  | (see [Conflicts](#conflicts-409)) | The sales-to-production and delivery rules                                       |
| `413`  | `PAYLOAD_TOO_LARGE`               | The request body is over 10 kB                                                   |
| `500`  | `INTERNAL_ERROR`                  | Unexpected error, with a generic message                                         |

## Production orders

| Method and path         | Body                                                                                 | Success                                                        | Errors              |
| ----------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ------------------- |
| `GET /api/orders`       | Query: `limit` (1–100, default 50), `offset` (≥ 0, default 0), optional `scope=open` | `200 { items: Order[], pagination: { limit, offset, total } }` | `400`               |
| `POST /api/orders`      | `{ productName, quantity, dueDate }`                                                 | `201` with the created order (status `PENDING`)                | `400`               |
| `PATCH /api/orders/:id` | `{ status }` (explicit target status)                                                | `200` with the updated order                                   | `400`, `404`, `409` |

Order: `{ id, productName, quantity, status, dueDate, urgency, sourceSalesOrder, createdAt, updatedAt }`.

- `sourceSalesOrder` is `{ id, number }` for an order created from a sales order, and `null` for a manually created one.
- `scope=open` returns only `PENDING` and `IN_PROGRESS` orders. The filter is applied before paging, so `pagination.total` counts open orders only. Without `scope`, all orders are returned. Any other `scope` value returns `400`.
- `urgency` is derived, not stored: for an open order it is `"overdue"` when `dueDate` is before today and `"due_today"` when it equals today, otherwise `null`. Completed orders are always `null`. Today is the calendar date in `Asia/Kuala_Lumpur`.
- `productName`: trimmed, 1–120 characters. `quantity`: positive integer.
- `dueDate`: real calendar date, `YYYY-MM-DD`. Past dates are accepted so overdue work remains representable.
- Lists are ordered by `dueDate`, then `id`.
- Only forward transitions are allowed. Skipping, going backwards, repeating, or changing a `COMPLETED` order returns `409`.

## Sales orders

| Method and path                               | Body                                     | Success                                             | Errors                                                    |
| --------------------------------------------- | ---------------------------------------- | --------------------------------------------------- | --------------------------------------------------------- |
| `GET /api/items`                              | Query: optional `q` (code or name, ≤ 60) | `200 { items: Item[] }` (at most 20, by code)       | `400`                                                     |
| `GET /api/sales-orders`                       | Query: `limit`, `offset`, `scope`        | `200 { items: SalesOrder[], pagination }`           | `400`                                                     |
| `POST /api/sales-orders`                      | `{ customerName, itemCode, quantity }`   | `201` with a `DRAFT` order                          | `400`                                                     |
| `POST /api/sales-orders/:id/issue`            | none                                     | `200` with the `ISSUED` order                       | `400`, `404`, `409`                                       |
| `POST /api/sales-orders/:id/production-order` | `{ dueDate }` only                       | `201` with the order, now carrying its `production` | `400`, `404`, `409` (draft, not make-to-order, or exists) |
| `POST /api/sales-orders/:id/delivery`         | none                                     | `201` with the order, now carrying its `delivery`   | `400`, `404`, `409` (see below)                           |

- `Item`: `{ code, name, unit, onHand, makeToOrder }`.
- `SalesOrder`: `{ id, number, customerName, item, quantity, status, delivery, production, createdAt, updatedAt }`. `number` is `SO-0001` style and `status` is `DRAFT` or `ISSUED`. `delivery` is `null` or `{ reference, createdAt }` (`DLV-0001` style). `production` is `null` or `{ id, status, dueDate }` for the linked production order.
- Lists are newest first. `scope=unfinished` returns orders without a delivery record and is applied before paging; omitted, all orders are returned.
- Each order has exactly one line item. On-hand stock is informational: no endpoint reserves or deducts it, and a quantity above on-hand is accepted.

### Conflicts (`409`)

| Code                        | When                                                                       |
| --------------------------- | -------------------------------------------------------------------------- |
| `INVALID_STATUS_TRANSITION` | Issuing an order that is already issued                                    |
| `ORDER_NOT_ISSUED`          | Creating a production order or delivery record for a draft                 |
| `NOT_MAKE_TO_ORDER`         | Creating a production order for an item that is not make-to-order          |
| `PRODUCTION_ALREADY_EXISTS` | Creating a second production order for the same sales order                |
| `PRODUCTION_REQUIRED`       | Delivery for a make-to-order order that has no production order yet        |
| `PRODUCTION_NOT_COMPLETED`  | Delivery for a make-to-order order whose production order is not Completed |
| `DELIVERY_ALREADY_EXISTS`   | Creating a second delivery record for the same sales order                 |

### How the rules are enforced

- **One delivery per order.** A `UNIQUE` constraint on `deliveries.sales_order_id` is the final guard, so concurrent requests cannot create two records.
- **One production order per sales order.** A partial `UNIQUE` index on `orders.source_sales_order_id` (only where it is not null) allows at most one. Manual production orders have no source and are unaffected.
- **Copied fields.** Creating a production order is one `INSERT … SELECT` that copies the product name (from the item), the quantity, and the source from the sales order. The request carries only `dueDate`.
- **The delivery gate.** The delivery insert only selects an issued order and, for a make-to-order item, only when its production order is `COMPLETED`. If it inserts nothing, the service explains which rule applied.
