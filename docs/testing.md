# Test inventory

Summary and verification limits are in the [README](../README.md#how-it-was-checked). This page lists what each automated test covers.

## Backend tests (`npm test`, Vitest + Supertest)

**136 tests in seven files**, each against a fresh in-memory SQLite database (one uses a temporary file to show persistence across reopening).

- **17 tests for the sales-to-production link** (`server/tests/production-link.test.ts`):
  - only the one flagged item is make-to-order, and the seed leaves SO-0003 awaiting production;
  - a draft or a non-make-to-order order is refused (`409`), with `404` and `400` cases;
  - product name, quantity, source, and Pending status are copied by the server, and caller-supplied copies of them are rejected;
  - manual orders keep working with no source;
  - a repeat is `409` with one row kept, including five concurrent requests and a direct insert hitting the partial `UNIQUE` index;
  - delivery is refused with no production order and while production is Pending or In progress, then succeeds once it is Completed;
  - stock is unchanged, other items deliver as before, and the delivery statement itself refuses a blocked order.
- **24 tests for sales** (`server/tests/sales.test.ts`): item search by code and name (with `%` matched literally); draft creation and validation; the draft, issue, delivery lifecycle; duplicate-delivery protection, including concurrent requests and the `UNIQUE` constraint; unchanged stock and over-stock quantities accepted; `scope=unfinished` filtering before paging; and the seed mix.
- **The original 95** (as reported by Claude Code earlier):
  - 50 integration tests: creation, validation failures, allowed and rejected transitions, 404, pagination and ordering, the safe 500 response, and database constraints.
  - 5 unit tests: the create-order schema rejecting invalid quantities, and the order service rejecting a skipped transition against a fake repository with no write.
  - 12 integration tests for the Open queue: filtering before paging, ordering and totals, backward compatibility without `scope`, invalid `scope` values, and urgency at the Kuala Lumpur business-day boundary.
  - 15 unit tests for the business date and the overdue / due-today rule, including the last and first second of a Kuala Lumpur day and completed orders never being labelled.
  - 13 tests for the seed, run with a fixed clock: the mix of overdue, due-today, later, and completed orders; due dates relative to the Kuala Lumpur business date; no future timestamps; deterministic output; and a second seed leaving existing data alone.

## Browser tests (`npm run test:e2e`, Playwright + Chromium)

Five tests, each starting from freshly seeded data (see [Running the browser tests](#running-the-browser-tests)):

- **Sales workflow** (`e2e/sales-workflow.spec.ts`): opens on Unfinished (four orders); saves a draft for Rubber gasket G7 from the item search; issues it; creates its delivery record. Checks that the order leaves Unfinished immediately, the count returns to four, the announcement names `SO-0007` and `DLV-0003`, and focus moves to the page heading. Also checks that a delivery request before issuing and a second one afterwards both return `409`, that All (also after a reload) shows `DLV-0003` on the order, that on-hand stock is unchanged, and that the Production queue is still reachable.
- **Sales-to-production handoff** (`e2e/workflow-handoff.spec.ts`): Production is the default screen; SO-0003 offers no delivery; the due date is required; the production order is created Pending with product, quantity, and source copied; a repeat and an early delivery return `409`; Production shows "From sales order SO-0003"; start and complete the linked order; then delivery succeeds, the order leaves Unfinished, and All shows the reference with production Completed.
- **Failed refresh after a successful save** (`e2e/failed-refresh.spec.ts`): completes Order 5 while failing only the list request that follows. The `PATCH` returns 200, the row leaves Open, the count drops from six to five, the completion message and the refresh error both appear, Try again recovers without a second `PATCH`, and All shows the order as Completed. Claude Code earlier reported that this test fails with a clear message when a completed order is left in Open after a failed refresh.
- **Mobile shell, one test per screen** (`e2e/mobile-shell.spec.ts`, 390 px viewport; Production and Sales). Two regressions are covered:
  - _Navigation height._ The shell is a grid with `min-height: 100vh`; when a screen was shorter than the viewport (an empty list or a failed load) the spare height stretched the navigation row, to about 300 px on Sales against 57 px normally. The test requires the nav to stay under 70 px with a failed first load, a failed refresh, and an empty list.
  - _Count behavior._ The count is not shown until the first successful load, so a failed first load shows no count and Try again is visible. After Try again succeeds the count appears. If a later refresh fails (switching to All with the list request blocked), the last loaded rows and count stay on screen with the error. A successful empty response still shows zero. Each step also requires no page-level horizontal overflow.
  - Limit: I have not run this spec against the old CSS to show that it fails there; the before-fix nav heights come from a scripted measurement, not from this test.

Neither the browser tests nor the scripted checks below are part of `npm run verify`; `npm run typecheck` does cover the test files.

## Running the browser tests

From a fresh clone:

```bash
npm install
npx playwright install chromium   # one-time download of the Chromium build Playwright uses
npm run test:e2e
```

On Linux, `npx playwright install --with-deps chromium` also installs the system libraries Chromium needs.

The command first checks that its dedicated ports are free and fails immediately if they are not, then builds the server and runs the tests. Playwright starts one process containing the compiled API on an in-memory SQLite database (port 4397), the client dev server proxying to it (4398), and a test-only reset hook (4399). The ports are separate from `npm run dev` and can be changed in `e2e/ports.mjs`.

**How the tests are isolated.** Before every test, a fixture (`e2e/fixtures.ts`) calls the reset hook, which empties the in-memory database and seeds it exactly like the demo. Each spec therefore starts from the same data, does not depend on file order, and can run alone, for example `npx playwright test e2e/workflow-handoff.spec.ts` after `npm run build -w server`.

## Earlier Chromium runs (scripts run and reported by Claude Code; not in this repository)

- **27 checks** on an isolated stack with a fresh database and exactly 51 open orders: Open is the default; switching between Open and All returns to page one; completing the only order on page two with the keyboard returns the queue to page one with a total of 50, shows the completion message, and moves focus to the Orders heading; and when the refresh after a successful completion fails, the order is already gone from the queue, the count and range stay coherent, the completion is confirmed, and Try again retries the failed page and recovers. All shows the completed order without an urgency label or action.
- **16 checks** on a freshly seeded demo walkthrough: the six open orders with their labels, completing Rubber gasket G7, finding it in All, and a second seed leaving the data alone.
- Earlier runs covered the create and status flow, the 390 px layout of the production queue with Tab and Right Arrow scrolling and no page-level sideways scroll, focus after row actions, and multi-page navigation and retry with focus preservation.
- **Sales screen and handoff, scripted by Claude Code in Chromium** (not repeated by me by hand): keyboard open and close of the new-order panel, item search and selection, saving a draft, issuing, and creating a delivery, with focus checked after each row action; and the handoff at 390 px, where the due-date form, production reference, and delivery blocker were readable and reachable and the page had no horizontal overflow. These runs found and fixed focus dropping to the page after row actions, a cramped item panel at 390 px, and a source label that wrapped in the middle of an order number.
