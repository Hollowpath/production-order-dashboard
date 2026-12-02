# Production Order Dashboard

An order desk with two screens, built as a Vue 3 client and an Express/SQLite API. All data in this repository is synthetic.

- **Production queue** (the default screen): a shift supervisor sees which production orders still need work, in due-date order, and moves them forward.
- **Sales orders** (`#/sales`): draft a sales order, issue it, and create a linked delivery record.

The screens are linked for one case. An issued sales order for a **make-to-order** item can create a production order, and its delivery then waits for that work.

## Demo walkthrough: from sales demand to delivery

A fresh seed includes **SO-0003**, an issued sales order for 40 PCS of Steel shaft S30 (the one make-to-order item). It is waiting for production.

1. **Create the production order.** Open **Sales orders** in the left rail. SO-0003 says "Make to order · no production order yet" and offers no delivery. Choose **Create production order**, enter a due date, and choose **Create**. A Pending production order is created with the product, quantity, and source copied by the server.
2. **Complete the linked work.** Open **Production queue**. The new order is in Open, labelled "From sales order SO-0003". Choose **Start order**, then **Complete order**.
3. **Create the delivery.** Return to **Sales orders**. SO-0003 shows its production order as Completed and now offers **Create delivery record**. Choose it: the order leaves Unfinished, the count drops, and the page announces the delivery reference. **All** shows the delivery on SO-0003.

**Rule of this demo: delivery waits for production.** A make-to-order sales order can only get its delivery record after its linked production order is Completed, and the server enforces it. Orders for other items need no production order and can get a delivery record as soon as they are issued.

**Rule of this demo: stock is informational.** On-hand stock is shown at order entry to help the person typing. Saving a draft, issuing, creating a production order, and creating a delivery record never reserve or deduct stock, never mark anything shipped, and never check the quantity against what is on hand.

## Quick start

Requires Node.js 24 (`package.json` declares `>=24 <25`).

```bash
npm install
npm run seed      # load synthetic production orders, items, and sales orders (each only if empty)
npm run dev       # API on http://127.0.0.1:3001; dashboard on http://localhost:5173
```

Open `http://localhost:5173` for the Production queue, or `http://localhost:5173/#/sales` for Sales orders.

A fresh seed gives eight production orders (six open: two Overdue, two Due today, two later), twelve items, and six sales orders. Four sales orders are Unfinished: two drafts, the issued SO-0003 awaiting production, and one issued order that can be delivered now. Two more already have delivery records (`DLV-0001`, `DLV-0002`, under All). Seeding only runs on empty tables and never changes existing data. To start over, point `DATABASE_PATH` at a new file or delete the local database file.

Other things to try:

- **Sales workflow.** **New sales order** opens a side panel: enter a customer, search the catalog (try `gasket`), pick an item, and enter a quantity. The panel shows the item's code, name, unit, and on-hand stock beside the quantity. **Save as Draft**, then **Issue**, then **Create delivery record**. Each order has one line item.
- **Production queue.** Open lists Pending and In progress orders, oldest due date first. **Overdue** and **Due today** use the calendar date in `Asia/Kuala_Lumpur`. **Start order** and **Complete order** move an order forward, **All** includes completed orders, and the form adds manual orders (which have no sales source).

## Running the checks

| Command             | Purpose                                                                 |
| ------------------- | ----------------------------------------------------------------------- |
| `npm run verify`    | Format check, lint, typecheck, backend tests, and production build      |
| `npm run test:e2e`  | Five Chromium browser tests on an isolated stack (not part of `verify`) |
| `npm test`          | Backend tests only (Vitest + Supertest)                                 |
| `npm run format`    | Fix formatting (`npm run format:check` only checks)                     |
| `npm run lint`      | ESLint                                                                  |
| `npm run typecheck` | `tsc` (server and e2e) and `vue-tsc` (client)                           |
| `npm run build`     | Compile the server and build the client                                 |

`better-sqlite3` is a native module that normally installs from a prebuilt binary. If none is available for your platform or Node version, `npm install` compiles it with node-gyp, which needs a C++ toolchain (on Windows, Visual Studio Build Tools with the C++ workload, plus Python). Install the toolchain, then run `npm rebuild better-sqlite3`.

Configuration (all optional): `PORT` (default `3001`; the API binds to `127.0.0.1` only) and `DATABASE_PATH` (default `server/local-data/orders.sqlite`; `:memory:` is supported). See `.env.example`. The `local-data/` directory is git-ignored.

**Browser tests.** From a fresh clone:

```bash
npm install
npx playwright install chromium   # one-time download of the Chromium build Playwright uses
npm run test:e2e
```

On Linux, `npx playwright install --with-deps chromium` also installs the system libraries Chromium needs. The command first checks that its dedicated ports are free and fails immediately if they are not, then builds the server and runs the tests. Playwright starts one process containing the compiled API on an in-memory SQLite database (port 4397), the client dev server proxying to it (4398), and a test-only reset hook (4399). The ports are separate from `npm run dev` and can be changed in `e2e/ports.mjs`.

**How the browser tests are isolated.** Before every test, a fixture (`e2e/fixtures.ts`) calls the reset hook, which empties the in-memory database and seeds it exactly like the demo. Each spec therefore starts from the same data, does not depend on file order, and can run alone, for example `npx playwright test e2e/workflow-handoff.spec.ts` after `npm run build -w server`.

## Engineering example: a failed refresh after a successful save

Completing an order in Open takes two requests: a `PATCH` that saves the completion, then a `GET` that refreshes the queue. They can fail independently.

The dashboard treats the save as final. When the `PATCH` succeeds, the order leaves the visible queue immediately and the count and range update. The page confirms the completion. If the refresh then fails, it also shows the refresh error with a **Try again** button, which re-requests the failed page without repeating the completion. The sales screen treats a delivery the same way: the order leaves Unfinished at once even if the refresh that follows fails.

**Why the distinction matters:** a successful save stands even when the list refresh fails. Leaving the order in Open would show a state that contradicts the server, and completing it again would fail, because a completed order is terminal and the API returns `409`.

**What I checked manually.** I used Chrome DevTools to block the Open queue's `GET` request and completed Order 5. It disappeared from Open, the count dropped, and the page confirmed the completion while showing the refresh error. I removed the block and clicked Try again. The error cleared, the order stayed out of Open, and the Network panel showed another list request and no second completion request. The same failure is covered by a repeatable browser test (`e2e/failed-refresh.spec.ts`).

## How it was checked

**Automated.** `npm run verify` and `npm run test:e2e` pass on the current code: 136 backend tests in seven files, and five Chromium browser tests: the sales workflow, the sales-to-production handoff, the failed-refresh workflow, and two mobile-shell regression tests (one per screen). The mobile-shell tests guard two 390 px problems: the navigation stretching to fill the viewport when a list was empty or failed to load, and a count of "0" showing before any load had succeeded. They check that the nav stays compact, that no count appears until the first successful load, that the last loaded rows and count stay after a later failed refresh, that a successful empty response still shows zero, and that the page does not scroll sideways. The test inventory is in [docs/testing.md](docs/testing.md).

**Manual checks (mine, synthetic data).**

- I reproduced the failed refresh described above and completed Rubber gasket G7 using only Tab and Enter.
- Before the Open and All views existed: the seeded list; a blank-quantity submission showing an error while the other inputs were preserved; creation of Order 9 with quantity 5; both status changes; the Completed order still visible after reload; the narrow-width layout; and visible keyboard focus on the table.

**Scripted by Claude Code, not repeated by me.** Earlier Chromium runs of the production queue, and a scripted pass over the sales screen and the handoff at desktop width and 390 px (the due-date form, production reference, and delivery blocker were readable and reachable, with no page-level horizontal overflow; focus after row actions and when the new-order panel closes was checked). Details are in [docs/testing.md](docs/testing.md).

**Not verified:**

- screen-reader behavior, including announcements for loading, empty, error, and success states, and the sales item picker;
- browsers other than Chromium, and touch use on a real device (390 px was a Chromium viewport);
- the 409 row-error flow in the UI, and a failed list refresh after a delivery (implemented, no test);
- the sales screen's layout, narrow-width behavior, and keyboard flow have not been checked by me by hand;
- the automated and scripted Chromium results have not been independently repeated by me;
- there are no client unit tests.

## Current limitations

- No authentication or authorization.
- Sales: one line item per order; no editing, cancelling, or deleting; the customer is free text; no prices, tax, or invoicing. The list shows the newest 50, with no pager or search.
- A delivery record is only a linked record with a reference: no shipping, stock reservation or deduction, or inventory integration. On-hand stock is static synthetic data.
- Only one item is make-to-order, with one production order per sales order. There is no bill of materials, material check, capacity planning, or production scheduling, and the due date is typed by hand.
- Production orders and the item catalog cannot be edited or deleted; production has no search and no priority scoring.
- The item picker is a search box with a list of buttons, not an ARIA combobox, and shows at most 20 matches.
- Urgency labels are computed when orders are fetched, so they do not change at midnight in Kuala Lumpur until the list is refreshed.
- Single-process SQLite; no multi-instance deployment story and no hosting configuration.
- Vite serves on `localhost` while the API binds to `127.0.0.1`; the dev proxy targets `127.0.0.1`.

## More documentation

- [docs/api.md](docs/api.md): endpoints, error codes, and how each rule is enforced.
- [docs/design.md](docs/design.md): architecture, design choices, assumptions, and what would justify scaling changes.
- [docs/testing.md](docs/testing.md): what each automated test covers, and the earlier scripted runs.

## AI assistance

Built with AI assistance.
