# Production Order Dashboard

A small full-stack tool for tracking manufacturing production orders. A planner can see all orders in due-date order, create a new order, and move each order forward through its lifecycle: `PENDING` → `IN_PROGRESS` → `COMPLETED`. All data in this repository is synthetic.

## Project Status

| Area                                                              | Status                         |
| ----------------------------------------------------------------- | ------------------------------ |
| Backend API (list, create, change status) with SQLite persistence | Implemented                    |
| Vue dashboard (table, create form, status actions, page controls) | Implemented                    |
| Backend automated tests                                           | Implemented (see Testing)      |
| Client automated tests                                            | Not implemented                |
| Authentication, deployment, hosting                               | Not implemented (out of scope) |

## Setup and Run

Requires Node.js 24 (the version this project was developed and tested on; `package.json` declares `>=24 <25`). The server uses `better-sqlite3`, a native module that normally installs from a prebuilt binary. If none is available for your platform or Node version, `npm install` falls back to compiling it with node-gyp, which needs a C++ toolchain (on Windows, Visual Studio Build Tools with the C++ workload; Python is also required). Install the toolchain and run `npm rebuild better-sqlite3`.

```bash
npm install
npm run seed      # optional: load 8 deterministic synthetic orders into the local database
npm run dev       # API on http://127.0.0.1:3001; Vite dev server on http://localhost:5173 proxying /api
```

Open `http://localhost:5173` for the dashboard.

| Command                | Purpose                                                           |
| ---------------------- | ----------------------------------------------------------------- |
| `npm run dev`          | Start the API and the Vite dev server together                    |
| `npm run seed`         | Insert the synthetic orders if the table is empty                 |
| `npm run verify`       | Format check, lint, typecheck, tests, and production build in one |
| `npm run format:check` | Prettier check (`npm run format` to fix)                          |
| `npm run lint`         | ESLint                                                            |
| `npm run typecheck`    | `tsc` (server) and `vue-tsc` (client)                             |
| `npm test`             | Backend tests (Vitest + Supertest)                                |
| `npm run build`        | Compile the server and build the client                           |

Configuration (all optional): `PORT` (default `3001`; the API binds to `127.0.0.1` only) and `DATABASE_PATH` (default `server/local-data/orders.sqlite`; `:memory:` is supported). See `.env.example`. The `local-data/` directory is git-ignored. To try the app without touching the default database, point `DATABASE_PATH` at a temporary file before running `npm run seed` and `npm run dev`.

## API Summary

All errors use one shape: `{ "error": { "code": "...", "message": "...", "details": [{ "field": "...", "message": "..." }] } }`. `details` appears only for field-level validation failures. Unexpected errors return a generic `INTERNAL_ERROR` message with no stack trace or database detail.

| Method and path         | Body                                                          | Success                                                        | Errors              |
| ----------------------- | ------------------------------------------------------------- | -------------------------------------------------------------- | ------------------- |
| `GET /api/orders`       | Query: `limit` (1–100, default 50), `offset` (≥ 0, default 0) | `200 { items: Order[], pagination: { limit, offset, total } }` | `400`               |
| `POST /api/orders`      | `{ productName, quantity, dueDate }`                          | `201` with the created order (status `PENDING`)                | `400`               |
| `PATCH /api/orders/:id` | `{ status }` (explicit target status)                         | `200` with the updated order                                   | `400`, `404`, `409` |

Order: `{ id, productName, quantity, status, dueDate, createdAt, updatedAt }`.

- `productName`: trimmed, 1–120 characters.
- `quantity`: positive integer.
- `dueDate`: real calendar date, `YYYY-MM-DD`. Past dates are accepted so overdue work remains representable.
- Unknown request fields (body or query) are rejected with `400`.
- Lists are ordered by `dueDate`, then `id`.
- Only forward transitions are allowed. Skipping, going backwards, repeating, or changing a `COMPLETED` order returns `409`. Request bodies over 10 kB return `413`, and unknown routes return `404`.

## Architecture

```
server/src
  app.ts              Express app factory (takes a database; no globals)
  index.ts            Process entry point: config -> database -> listen
  config.ts           Host, port, and database path
  errors.ts           AppError, 404 handler, JSON error middleware
  db/                 Connection, migration runner, and schema SQL (db/schema.ts: constraints + indexes)
  orders/
    orders.routes     HTTP only: parse input, call the service, set status codes
    order.schemas     Zod validation (dates, quantity, status, pagination)
    order.service     Business rules: initial status, transition rules, timestamps
    order.repository  All order queries (the only SQL outside the migrations)
  seed.ts             Deterministic synthetic data (seed-cli.ts is the runnable wrapper)
client/src
  api.ts              Typed fetch wrapper over relative /api URLs; ApiError with field details
  format.ts           Status labels and timezone-free due-date formatting
  stores/orders.ts    Pinia store: orders, pagination, load/create/row request state
  components/         OrderForm.vue (create form), OrderTable.vue (table, row actions, pager)
  App.vue, style.css  Page shell and plain CSS
```

SQL lives in two places: order queries in the repository module (`order.repository.ts`) and schema SQL in the migrations (`db/schema.ts`). Routes and services contain none.

Status changes use a conditional `UPDATE ... WHERE id = ? AND status = ?`, so a concurrent change surfaces as a `409` rather than a lost update.

The client keeps server ordering and pages with the `pagination` metadata the API returns. Creating an order refreshes the current page and confirms the new order's ID even if it falls outside the visible page. Status actions send the explicit target status ("Start order" for Pending, "Complete order" for In progress; Completed orders have no action), block repeat clicks while a request is pending, and show failures beside the affected row with a refresh link. A failed page load keeps the previous page and range on screen, and "Try again" retries the page that failed.

## Design Note

The interface follows Dieter Rams's emphasis on usefulness and clarity ("as little design as possible"):

- **Readable table first.** The table has the most visual weight; quantities are right-aligned with tabular figures so they compare at a glance, and the due date is shown without time zone conversion.
- **Restrained action styling.** There is one accent-coloured primary action (Create order). Row actions are plain outlined buttons, and Completed rows have none.
- **Text-labelled statuses.** Every status is spelled out (Pending, In progress, Completed). The small marker beside it is decoration, so meaning never depends on colour alone.

## Technical Choices

- **TypeScript everywhere**, strict compiler settings, npm workspaces for `client` and `server`.
- **Express + Zod**: schemas validate bodies and query strings; `strictObject` rejects unknown fields.
- **SQLite via better-sqlite3**: no infrastructure to run, and a synchronous API keeps the code simple. Constraints (positive quantity, allowed statuses, date format) live in the schema as well as in the API.
- **Explicit status in PATCH** instead of a toggle, so a stale client cannot silently advance an order twice.
- **Calendar dates as plain strings** (`YYYY-MM-DD`), displayed without any time zone conversion.
- **Vue 3 + Vite + Pinia**, plain CSS, no UI library, to keep the dependency set small.
- **Vitest + Supertest** for fast, isolated API tests.

## Assumptions

- A single API instance owns the SQLite file.
- Dates are calendar dates without time zones. Timestamps are UTC ISO 8601 strings generated by the server.
- Orders are not edited or deleted after creation; only their status advances.
- The dashboard uses the API's default page size (50) and does not expose `limit`.
- Overdue work is allowed and shown like any other order; no overdue highlighting or priority scoring is implemented.

## Testing

**Automated (reported by Claude Code).** `npm run verify` runs the format check, lint, typecheck, backend tests, and production build. Claude Code reported it passing with 56 backend tests in two files, as the earlier baseline before the later UI-only fixes (the backend suite and the production build were not re-run for those fixes; see the Chromium checks below for what was): **5 unit tests** (the create-order schema rejecting invalid quantities, and the order service rejecting a skipped transition against a fake repository with no write) and **51 integration tests** (the HTTP API through Supertest against a fresh in-memory SQLite database per test; one test uses a temporary file to show persistence across reopening). The integration tests cover creation, validation failures, allowed and rejected transitions, 404, pagination and ordering, the safe 500 response, database constraints, and seed determinism. Claude Code also ran HTTP smoke checks through the Vite proxy against an isolated database. These results come from Claude Code's own run, not from independent re-execution.

**Chromium checks (run and reported by Claude Code).** After the dashboard was built, Claude Code ran Playwright scripts against Chromium with a fresh synthetic database (the scripts are not part of this repository). It reported these results:

- **Create and status flow (desktop):** submitting with Quantity blank showed the inline error, kept the product and date, and focused Quantity. Typing 5 created the order. Start order and Complete order then moved it to Completed, and it still showed Completed after a reload.
- **390 px width:** form controls fit, and focus rings are visible. With Tab and Right Arrow the table region scrolls to reveal Due date and Action, and the document scroll width equals the viewport width (390) with zero page-level horizontal scroll. Before the fix the document was 654 px wide and the page scrolled sideways.
- **Row-action focus:** with Tab and Enter, Start order moves focus to that row's Complete order button, and Complete order moves it to the row.
- **Multi-page navigation and retry:** with 65 synthetic orders, Next and Previous move focus to the Orders heading on success. A failed Next or Previous keeps the current rows and range and moves focus to Try again. A second failure keeps focus on Try again, and a successful retry loads the intended page and focuses the heading. Focus the user moved elsewhere while a request was pending was preserved.

After these UI fixes Claude Code reported the format check, lint, and typecheck passing. These are Claude Code's own reported results, not owner-observed.

**Manual browser checks (performed by the project owner, synthetic data).** The owner observed:

- the seeded list;
- a blank-quantity submission showing an error while the other inputs were preserved;
- successful creation of Order 9 with quantity 5 (this verified numeric quantity handling in the browser);
- both status changes (Start order, Complete order);
- the Completed order still visible after reload;
- the narrow-width layout;
- visible keyboard focus on the table.

**Not verified:**

- screen-reader behavior, including announcements for loading, empty, error, and success states;
- browsers other than Chromium;
- mouse use after the focus changes;
- the 409 row-error flow in the UI;
- the owner has not independently repeated the Chromium checks above;
- there are no automated client tests in the repository.

## Scaling and Future Service Separation

None of this is implemented; it describes what would justify each change.

- **Pagination.** Offset pagination is adequate while the list is small. Switching to keyset pagination (continuing from the last `(due_date, id)`) would be justified if offsets reach large values and slow queries, or if users see rows shift or repeat between pages because orders are being added while they page. Status filtering would reuse the existing `(status, due_date, id)` index. The `total` count would then also need review.
- **PostgreSQL.** Order queries live in the repository module and schema SQL in the migrations, so a move is contained to those two places. It would be justified by more than one API instance, many concurrent writers, a need for managed backups, replication or high availability, or reporting queries that compete with day-to-day updates.
- **A separate service.** Order management could become its own service behind the same HTTP contract if other systems (for example scheduling or ERP integrations) need it, if it must scale or deploy independently of the dashboard, or if different teams come to own it. Until then a single process is simpler to run and reason about.

## Automation Goal (Non-Technical)

SuDu AI aims to reduce manual work in operations. Today, planners can end up tracking which jobs are waiting, running, or finished across notes and spreadsheets. This dashboard puts every order in one shared list and enforces the correct order of steps, so nothing is marked complete before it has started. It is a small foundation for that goal: a single, consistent record that later automation could read from or write to. No time or cost savings have been measured.

## Current Limitations

- No authentication or authorization.
- No editing or deletion of orders, no status filtering, and no search.
- No overdue highlighting or priority scoring.
- Single-process SQLite; no multi-instance deployment story, and no deployment or hosting configuration.
- No automated client tests in the repository; browser behavior was checked manually by the owner and with ad hoc Playwright scripts run by Claude Code (see Testing), with the gaps listed there.
- Vite serves on `localhost` while the API binds to `127.0.0.1`; the dev proxy targets `127.0.0.1`.

## AI Usage Log

The full log is in [`docs/ai-usage-log.md`](docs/ai-usage-log.md). It quotes the exact prompts sent to Claude Code with short verbatim excerpts of its reports. It also quotes Codex's initial request (with three local paths, the assessment link, and the application dates redacted) and the relevant Codex excerpts. Codex's full replies were not supplied, so the rest of its role is recorded from the owner's summary. Codex reviewed the Claude Code reports and the files they described. Summary of who did what:

- **Owner:** directed the work; declined a bundled smoke-test-and-cleanup command and asked for the steps to be run separately; performed the manual browser walkthrough with synthetic data (see Testing).
- **Codex:** drafted the prompts and inspected the actual files. Its review found missing isolated unit tests, the Node engine mismatch, API loopback binding, the numeric quantity crash, and the failed-page retry targeting the last successful page, and it inspected the fixes. Codex inspected the pagination retry in source; Claude Code later exercised it in Chromium.
- **Claude Code:** implemented the code, tests, and documentation edits, and ran and reported the automated (`npm run verify`) and HTTP smoke checks. It could not use the Chrome extension, but later ran Playwright Chromium checks and fixed the two UI issues and the Next/Previous focus issue they found.

Remaining gaps, listed at the end of the log: the full Codex replies are missing, and screen-reader behavior, other browsers, mouse use after the focus changes, and the UI's 409 row-error flow are unverified. The owner verified numeric quantity in the browser.
