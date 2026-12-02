# Production Order Dashboard

A dashboard for a shift supervisor to see which production orders still need work, in due-date order, and to move them forward. It is a Vue 3 client and an Express/SQLite API. All data in this repository is synthetic.

## The shift supervisor's workflow in Open

Open is the default view. It lists unfinished orders (Pending and In progress), oldest due date first, then by ID.

- **Spot what is late.** An open order is labelled **Overdue** when its due date is before today and **Due today** when it matches. "Today" is the current calendar date in `Asia/Kuala_Lumpur`. Due dates are compared as calendar dates and never shifted.
- **Move orders forward.** **Start order** turns a Pending order into In progress, and **Complete order** finishes it. A completed order leaves Open at once, the count updates, and a message confirms the completion.
- **Add work.** The form takes a product name, a whole-number quantity, and a due date. New orders start as Pending.
- **Review finished work.** **All** includes completed orders, which never carry an urgency label. Switching between Open and All returns to page one.

## Quick start

Requires Node.js 24 (`package.json` declares `>=24 <25`).

```bash
npm install
npm run seed      # load eight synthetic orders (only if the database is empty)
npm run dev       # API on http://127.0.0.1:3001; dashboard on http://localhost:5173
```

Open `http://localhost:5173`.

## Demo walkthrough

A fresh seed gives Open six orders: two **Overdue**, two **Due today**, and two due later. All adds two completed orders.

1. **Find the oldest open order.** It is the first row in Open: Rubber gasket G7, Pending, labelled Overdue.
2. **Advance it to Completed.** Select **Start order**, then **Complete order**. The order leaves Open and the count drops from six to five.
3. **Find it again in All.** Select **All**. The order appears among the earliest due dates with the status Completed and no urgency label.

The sample due dates are set relative to the current date in `Asia/Kuala_Lumpur` when the seed runs, so a fresh seed always includes overdue, due-today, later, and completed orders. Seeding only runs when the database is empty and never changes existing orders. To start over, point `DATABASE_PATH` at a new file or delete the local database file.

## Engineering example: a failed refresh after a successful save

Completing an order in Open takes two requests: a `PATCH` that saves the completion, then a `GET` that refreshes the queue. They can fail independently.

The dashboard treats the save as final. When the `PATCH` succeeds, the order leaves the visible queue immediately and the count and range update. The page confirms the completion. If the refresh then fails, it also shows the refresh error with a **Try again** button, which re-requests the failed page without repeating the completion. If the refresh succeeds and the page is now empty, the view moves to the last valid page.

**Why the distinction matters:** a successful save stands even when the list refresh fails. Leaving the order in Open would show a state that contradicts the server, and completing it again would fail, because a completed order is terminal and the API returns `409`.

**What I checked manually.** I used Chrome DevTools to block the Open queue's `GET` request and completed Order 5. It disappeared from Open, the count dropped, and the page confirmed the completion while showing the refresh error. I removed the block and clicked Try again. The error cleared, the order stayed out of Open, and the Network panel showed another list request and no second completion request.

The same failure is covered by a repeatable browser test, `npm run test:e2e` (see Browser regression test).

## Setup details

`better-sqlite3` is a native module that normally installs from a prebuilt binary. If none is available for your platform or Node version, `npm install` compiles it with node-gyp, which needs a C++ toolchain (on Windows, Visual Studio Build Tools with the C++ workload, plus Python). Install the toolchain, then run `npm rebuild better-sqlite3`.

| Command                | Purpose                                                           |
| ---------------------- | ----------------------------------------------------------------- |
| `npm run dev`          | Start the API and the Vite dev server together                    |
| `npm run seed`         | Insert the synthetic orders if the table is empty                 |
| `npm run verify`       | Format check, lint, typecheck, tests, and production build in one |
| `npm run format:check` | Prettier check (`npm run format` to fix)                          |
| `npm run lint`         | ESLint                                                            |
| `npm run typecheck`    | `tsc` (server) and `vue-tsc` (client)                             |
| `npm test`             | Backend tests (Vitest + Supertest)                                |
| `npm run test:e2e`     | Chromium browser test of the failed-refresh workflow (Playwright) |
| `npm run build`        | Compile the server and build the client                           |

Configuration (all optional): `PORT` (default `3001`; the API binds to `127.0.0.1` only) and `DATABASE_PATH` (default `server/local-data/orders.sqlite`; `:memory:` is supported). See `.env.example`. The `local-data/` directory is git-ignored. To try the app without touching the default database, point `DATABASE_PATH` at a temporary file before running `npm run seed` and `npm run dev`.

### Browser regression test

`npm run test:e2e` runs one Playwright test in Chromium for the failed-refresh workflow described above. From a fresh clone:

```bash
npm install
npx playwright install chromium   # one-time download of the Chromium build Playwright uses
npm run test:e2e
```

On Linux, `npx playwright install --with-deps chromium` also installs the system libraries Chromium needs.

The command first checks that its dedicated ports are free and fails immediately with a message if they are not, then builds the server and runs the test. Playwright starts one process containing the compiled API on a fresh in-memory SQLite database, seeded like the demo, on port 4397, and the client dev server on port 4398 proxying to it. These ports are separate from `npm run dev` (3001 and 5173) and can be changed in `e2e/ports.mjs`.

The test loads Open, completes Order 5 (In progress) while failing only the list request that follows, and checks that the `PATCH` returns 200, the completed row leaves Open, the count drops from six to five, the completion message appears, and the refresh error is shown. Try again then recovers the list without a second `PATCH`, and All shows the order as Completed. The test is not part of `npm run verify`; `npm run typecheck` does cover its files.

## API Summary

All errors use one shape: `{ "error": { "code": "...", "message": "...", "details": [{ "field": "...", "message": "..." }] } }`. `details` appears only for field-level validation failures. Unexpected errors return a generic `INTERNAL_ERROR` message with no stack trace or database detail.

| Method and path         | Body                                                                                 | Success                                                        | Errors              |
| ----------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ------------------- |
| `GET /api/orders`       | Query: `limit` (1–100, default 50), `offset` (≥ 0, default 0), optional `scope=open` | `200 { items: Order[], pagination: { limit, offset, total } }` | `400`               |
| `POST /api/orders`      | `{ productName, quantity, dueDate }`                                                 | `201` with the created order (status `PENDING`)                | `400`               |
| `PATCH /api/orders/:id` | `{ status }` (explicit target status)                                                | `200` with the updated order                                   | `400`, `404`, `409` |

Order: `{ id, productName, quantity, status, dueDate, urgency, createdAt, updatedAt }`.

- `scope=open` returns only `PENDING` and `IN_PROGRESS` orders. The filter is applied before paging, so `pagination.total` counts open orders only. Without `scope`, all orders are returned. Any other `scope` value returns `400`.
- `urgency` is derived, not stored: for an open order it is `"overdue"` when `dueDate` is before today and `"due_today"` when it equals today, otherwise `null`. Completed orders are always `null`. Today is the calendar date in `Asia/Kuala_Lumpur`.
- `productName`: trimmed, 1–120 characters.
- `quantity`: positive integer.
- `dueDate`: real calendar date, `YYYY-MM-DD`. Past dates are accepted so overdue work remains representable.
- Unknown request fields (body or query) are rejected with `400`.
- Lists are ordered by `dueDate`, then `id`.
- Only forward transitions are allowed. Skipping, going backwards, repeating, or changing a `COMPLETED` order returns `409`. Request bodies over 10 kB return `413`, and unknown routes return `404`.

## Architecture

```
server/src
  app.ts              Express app factory (takes a database and optional clock; no globals)
  index.ts            Process entry point: config -> database -> listen
  config.ts           Host, port, and database path
  errors.ts           AppError, 404 handler, JSON error middleware
  db/                 Connection, migration runner, and schema SQL (db/schema.ts: constraints + indexes)
  orders/
    orders.routes     HTTP only: parse input, call the service, set status codes
    order.schemas     Zod validation (dates, quantity, status, pagination, scope)
    order.service     Business rules: initial status, transition rules, timestamps, urgency
    order.repository  All order queries (the only SQL outside the migrations)
    urgency.ts        Business time zone and the overdue / due-today rule
  seed.ts             Synthetic orders dated relative to the business date (seed-cli.ts is the runnable wrapper)
client/src
  api.ts              Typed fetch wrapper over relative /api URLs; ApiError with field details
  format.ts           Status and urgency labels, timezone-free due-date formatting
  stores/orders.ts    Pinia store: view, orders, pagination, load/create/row request state
  components/         OrderForm.vue (create form), OrderTable.vue (view switch, table, row actions, pager)
  App.vue, style.css  Page shell and plain CSS
```

SQL lives in two places: order queries in the repository module (`order.repository.ts`) and schema SQL in the migrations (`db/schema.ts`). Routes and services contain none.

Status changes use a conditional `UPDATE ... WHERE id = ? AND status = ?`, so a concurrent change surfaces as a `409` rather than a lost update.

The client keeps server ordering and pages with the `pagination` metadata the API returns. Creating an order refreshes the current page and confirms the new order's ID even if it falls outside the visible page. Status actions send the explicit target status, block repeat clicks while a request is pending, and show failures beside the affected row with a refresh link. A failed page load keeps the previous page and range on screen, and Try again retries the page that failed.

## Design Note

The interface follows Dieter Rams's emphasis on usefulness and clarity ("as little design as possible"):

- **Readable table first.** The table has the most visual weight; quantities are right-aligned with tabular figures so they compare at a glance, and the due date is shown without time zone conversion.
- **Restrained action styling.** There is one accent-coloured primary action (Create order). Row actions are plain outlined buttons, and Completed rows have none.
- **Text-labelled status and urgency.** Every status and urgency is spelled out (Pending, In progress, Completed, Overdue, Due today). The small markers are decoration, so meaning never depends on colour alone.

## Technical Choices

- **TypeScript everywhere**, strict compiler settings, npm workspaces for `client` and `server`.
- **Express + Zod**: schemas validate bodies and query strings; `strictObject` rejects unknown fields.
- **SQLite via better-sqlite3**: no infrastructure to run, and a synchronous API keeps the code simple. Constraints (positive quantity, allowed statuses, date format) live in the schema as well as in the API.
- **Explicit status in PATCH** instead of a toggle, so a stale client cannot silently advance an order twice.
- **Calendar dates as plain strings** (`YYYY-MM-DD`), displayed without any time zone conversion.
- **Urgency computed by the API**, so one documented business time zone and one tested rule apply to every client.
- **Vue 3 + Vite + Pinia**, plain CSS, no UI library, to keep the dependency set small.
- **Vitest + Supertest** for fast, isolated API tests.

## Assumptions

- A single API instance owns the SQLite file.
- Dates are calendar dates without time zones. Timestamps are UTC ISO 8601 strings generated by the server.
- Orders are not edited or deleted after creation; only their status advances.
- The dashboard uses the API's default page size (50) and does not expose `limit`.
- Urgency is a label only; there is no priority scoring.

## Testing and verification

**`npm run verify`** runs the format check, lint, typecheck, backend tests, and production build. Claude Code reported it passing with **95 backend tests in five files**:

- 50 integration tests (HTTP API through Supertest against a fresh in-memory SQLite database per test; one uses a temporary file to show persistence across reopening): creation, validation failures, allowed and rejected transitions, 404, pagination and ordering, the safe 500 response, and database constraints.
- 5 unit tests: the create-order schema rejecting invalid quantities, and the order service rejecting a skipped transition against a fake repository with no write.
- 12 integration tests for the Open queue: filtering before paging, ordering and totals, backward compatibility without `scope`, invalid `scope` values, and urgency in responses at the Kuala Lumpur business-day boundary.
- 15 unit tests for the business date and the overdue / due-today rule, including the last and first second of a Kuala Lumpur day and completed orders never being labelled.
- 13 tests for the seed, run with a fixed clock: the mix of two overdue, two due-today, two later, and two completed orders; open due dates relative to the Kuala Lumpur business date, including across business midnight; the Open queue starting with an overdue Pending order; no future timestamps; deterministic output; and a second seed leaving existing data alone.

**Browser regression test in the repository (`npm run test:e2e`).** One Chromium test of the failed-refresh workflow. Claude Code reported it passing (1 test), and also confirmed it fails with a clear message when a completed order is left in Open after a failed refresh.

**Earlier Chromium runs (Playwright scripts run and reported by Claude Code; not part of this repository).**

- **27 checks** on an isolated stack with a fresh database and exactly 51 open orders: Open is the default; switching between Open and All returns to page one; completing the only order on page two with the keyboard returns the queue to page one with a total of 50, shows the completion message, and moves focus to the Orders heading; and when the refresh after a successful completion fails, the order is already gone from the queue, the count and range stay coherent, the completion is confirmed, and Try again retries the failed page and recovers. All shows the completed order without an urgency label or action.
- **16 checks** on a freshly seeded demo walkthrough: the six open orders with their labels, completing Rubber gasket G7, finding it in All, and a second seed leaving the data alone.
- Earlier runs covered the create and status flow, the 390 px layout with Tab and Right Arrow scrolling and no page-level sideways scroll, focus after row actions, and multi-page navigation and retry with focus preservation.

**Manual checks (mine, synthetic data).**

- I reproduced the failed refresh described above and completed Rubber gasket G7 using only Tab and Enter.
- Before the Open and All views existed: the seeded list; a blank-quantity submission showing an error while the other inputs were preserved; creation of Order 9 with quantity 5; both status changes; the Completed order still visible after reload; the narrow-width layout; and visible keyboard focus on the table.

**Not verified:**

- screen-reader behavior, including announcements for loading, empty, error, and success states;
- browsers other than Chromium;
- the 409 row-error flow in the UI;
- the automated Chromium results above have not been independently repeated by me;
- there are no client unit tests; the repository's only browser test covers the failed-refresh workflow.

## Scaling and Future Service Separation

None of this is implemented; it describes what would justify each change.

- **Pagination.** Offset pagination is adequate while the list is small. Switching to keyset pagination (continuing from the last `(due_date, id)`) would be justified if offsets reach large values and slow queries, or if users see rows shift or repeat between pages because orders are being added while they page. The `total` count would then also need review.
- **PostgreSQL.** Order queries live in the repository module and schema SQL in the migrations, so a move is contained to those two places. It would be justified by more than one API instance, many concurrent writers, a need for managed backups, replication or high availability, or reporting queries that compete with day-to-day updates.
- **A separate service.** Order management could become its own service behind the same HTTP contract if other systems (for example scheduling or ERP integrations) need it, if it must scale or deploy independently of the dashboard, or if different teams come to own it. Until then a single process is simpler to run and reason about.

## Current Limitations

- No authentication or authorization.
- No editing or deletion of orders and no search; the only filter is Open or All.
- No priority scoring.
- Urgency labels are computed when orders are fetched, so they do not change at midnight in Kuala Lumpur until the list is refreshed.
- Single-process SQLite; no multi-instance deployment story, and no deployment or hosting configuration.
- Screen-reader behavior is untested, and only Chromium was exercised (see Testing and verification).
- No client unit tests, and one browser test (the failed-refresh workflow, `npm run test:e2e`).
- Vite serves on `localhost` while the API binds to `127.0.0.1`; the dev proxy targets `127.0.0.1`.

## AI assistance

Built with AI assistance.
