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
];
