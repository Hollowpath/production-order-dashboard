// Versioned schema. Each entry runs once, in order, tracked via PRAGMA user_version.
export const migrations: readonly string[] = [
  `
  CREATE TABLE orders (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    product_name TEXT    NOT NULL CHECK (length(product_name) BETWEEN 1 AND 120),
    quantity     INTEGER NOT NULL CHECK (quantity > 0),
    status       TEXT    NOT NULL CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED')),
    due_date     TEXT    NOT NULL CHECK (due_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    created_at   TEXT    NOT NULL,
    updated_at   TEXT    NOT NULL
  );
  -- Supports the default list ordering (due date, then id).
  CREATE INDEX idx_orders_due_date_id ON orders (due_date, id);
  -- Supports future status-filtered lists in the same order.
  CREATE INDEX idx_orders_status_due_date_id ON orders (status, due_date, id);
  `,
  // Sales workflow: a small synthetic item catalog, one-line sales orders, and delivery records.
  // Stock (on_hand) is informational only: nothing in this schema reserves or deducts it.
  `
  CREATE TABLE items (
    code    TEXT    PRIMARY KEY CHECK (length(code) BETWEEN 1 AND 30),
    name    TEXT    NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
    unit    TEXT    NOT NULL CHECK (length(unit) BETWEEN 1 AND 10),
    on_hand INTEGER NOT NULL CHECK (on_hand >= 0)
  );
  CREATE TABLE sales_orders (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_name TEXT    NOT NULL CHECK (length(customer_name) BETWEEN 1 AND 120),
    item_code     TEXT    NOT NULL REFERENCES items (code),
    quantity      INTEGER NOT NULL CHECK (quantity > 0),
    status        TEXT    NOT NULL CHECK (status IN ('DRAFT', 'ISSUED')),
    created_at    TEXT    NOT NULL,
    updated_at    TEXT    NOT NULL
  );
  -- At most one delivery record per sales order, enforced by the database as well as the service.
  CREATE TABLE deliveries (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    sales_order_id INTEGER NOT NULL UNIQUE REFERENCES sales_orders (id),
    created_at     TEXT    NOT NULL
  );
  `,
  // Make-to-order demand: an item flag, and the source sales order on a production order. The
  // partial unique index allows at most one production order per sales order; manual production
  // orders have no source and are unaffected.
  `
  ALTER TABLE items ADD COLUMN make_to_order INTEGER NOT NULL DEFAULT 0 CHECK (make_to_order IN (0, 1));
  ALTER TABLE orders ADD COLUMN source_sales_order_id INTEGER REFERENCES sales_orders (id);
  CREATE UNIQUE INDEX idx_orders_source_sales_order
    ON orders (source_sales_order_id) WHERE source_sales_order_id IS NOT NULL;
  `,
];
