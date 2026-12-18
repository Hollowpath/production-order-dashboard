# Production Order Dashboard

A record of a completed take-home, and of what I learned from it afterward. Development has ended. It is a Vue 3 client and an Express/SQLite API, and all data in it is synthetic.

## What the final app does

It has two screens, switched from a left rail.

| Screen                        | Used by                          | What it does                                                                                                                                                                                                                                         |
| ----------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Production queue** (`/`)    | A shift supervisor               | Lists Pending and In progress production orders, oldest due date first, with Overdue and Due today labels. Start and complete orders, switch between Open and All, and add manual orders. Orders created from a sale are labelled with their source. |
| **Sales orders** (`/#/sales`) | Someone taking and issuing sales | Lists Unfinished sales orders (All is one click away). A side panel drafts an order with a searchable item picker that shows stock beside the quantity. Draft, then Issue, then create a production order or a delivery record.                      |

The screens are linked for one case: an issued sales order for a **make-to-order** item can create a production order, and its delivery then waits until that work is Completed. Everything else on the two screens is independent. The API, design, and tests are covered in the [documentation](#documentation).

## Run it locally

Requires Node.js 24 (`package.json` declares `>=24 <25`).

```bash
npm install
npm run seed      # synthetic production orders, items, and sales orders (each only if empty)
npm run dev       # API on http://127.0.0.1:3001; dashboard on http://localhost:5173
```

Open `http://localhost:5173` for the Production queue, or `http://localhost:5173/#/sales` for Sales orders.

A fresh seed gives eight production orders (six open), twelve items, and six sales orders. Seeding only runs on empty tables and never changes existing data. To start over, point `DATABASE_PATH` at a new file or delete the local database file (`server/local-data/orders.sqlite` by default). `PORT` (default `3001`) is also configurable; see `.env.example`.

`better-sqlite3` is a native module that normally installs from a prebuilt binary. If none is available for your platform or Node version, `npm install` compiles it with node-gyp, which needs a C++ toolchain (on Windows, Visual Studio Build Tools with the C++ workload, plus Python). Install the toolchain, then run `npm rebuild better-sqlite3`.

## Walkthrough: from sales demand to delivery

A fresh seed includes **SO-0003**, an issued sales order for 40 PCS of Steel shaft S30, the one make-to-order item. It is waiting for production.

1. **Create the production order.** Open **Sales orders**. SO-0003 says "Make to order · no production order yet" and offers no delivery. Choose **Create production order**, enter a due date, and choose **Create**. A Pending production order is created, with the product, quantity, and source copied by the server.
2. **Complete the linked work.** Open **Production queue**. The new order is in Open, labelled "From sales order SO-0003". Choose **Start order**, then **Complete order**.
3. **Create the delivery.** Return to **Sales orders**. SO-0003 shows its production order as Completed and now offers **Create delivery record**. Choose it: the order leaves Unfinished, the count drops, and the page announces the delivery reference. **All** shows the delivery on SO-0003.

**Rule of this demo: delivery waits for production.** A make-to-order sales order can only get its delivery record after its linked production order is Completed, and the server enforces it. Orders for other items can get a delivery record as soon as they are issued.

**Rule of this demo: stock is informational.** On-hand stock is shown at order entry. Saving a draft, issuing, creating a production order, and creating a delivery record never reserve or deduct stock, never mark anything shipped, and never check the quantity against what is on hand.

## Running the checks

```bash
npm run verify      # format check, lint, typecheck, backend tests, production build
npm run test:e2e    # Chromium browser tests on an isolated stack (not part of verify)
```

The browser tests need a one-time `npx playwright install chromium`. Setup details are in the [testing guide](docs/testing.md#running-the-browser-tests).

## A failed refresh after a successful save

Completing an order in Open takes two requests: a `PATCH` that saves the completion, then a `GET` that refreshes the queue. They can fail independently. The dashboard treats the save as final: the order leaves the visible queue at once, the count updates, and the page confirms the completion. If the refresh then fails, the page also shows the error and a **Try again** button, which re-requests the list without repeating the completion. A completed order is terminal, so repeating the completion would only return `409`. The sales screen treats a delivery the same way.

**What I checked manually.** I used Chrome DevTools to block the Open queue's `GET` request and completed Order 5. It disappeared from Open, the count dropped, and the page confirmed the completion while showing the refresh error. I removed the block and clicked Try again. The error cleared, the order stayed out of Open, and the Network panel showed another list request and no second completion request. I also completed Rubber gasket G7 using only Tab and Enter. A browser test (`e2e/failed-refresh.spec.ts`) covers the same failure.

## How it was checked

- **Automated.** The last full runs of `npm run verify` and `npm run test:e2e` passed: 136 backend tests and five Chromium browser tests. Claude Code re-ran both on 18 December 2026 at commit `746970e`, with the same results ([engineering readiness](docs/engineering-readiness.md#verification-evidence)). The browser suite is Chromium-only and does not cover the stale-order `409` in the UI. What each test covers is in the [testing guide](docs/testing.md).
- **Mine, by hand.** The DevTools check above. On the first version of the list, before the Open and All views existed, I also checked the seeded list, a blank-quantity error that kept the other inputs, creating an order, both status changes, the order persisting after reload, the narrow layout, and visible keyboard focus on the table.
- **Mine, by hand, in Firefox (an earlier check).** I reproduced the stale-order `409` using two tabs. **Refresh orders** sent a `GET` that returned `200`, cleared the error, and showed the current In progress status, without sending another `PATCH`.
- **Scripted by Claude Code, not repeated by me.** Chromium scripts over the production queue, the sales screen, the handoff, and the 390 px layouts and error states. They are described in the testing guide.

**Not verified:**

- screen-reader behavior, including announcements for loading, empty, error, and success states, and the sales item picker;
- other browsers beyond that one Firefox check (the automated suite is Chromium-only), and touch use on a real device (390 px was a Chromium viewport);
- the stale-order `409` in the UI has no automated test and was checked only by hand, once, in Firefox (above);
- a failed list refresh after a delivery (implemented, no test);
- the sales screen's layout, narrow-width behavior, and keyboard flow have not been checked by me by hand;
- the automated and scripted Chromium results have not been independently repeated by me;
- there are no client unit tests.

## Limitations

- No authentication or authorization.
- Sales orders have one line item, cannot be edited, cancelled, or deleted, and have a free-text customer, no prices, tax, or invoicing. The list shows the newest 50, with no pager or search.
- A delivery record is only a linked record with a reference: no shipping, stock reservation or deduction, or inventory integration. Stock is static synthetic data.
- Only one item is make-to-order, with one production order per sales order. There is no bill of materials, material check, capacity planning, or scheduling, and the due date is typed by hand.
- Production orders and the item catalog cannot be edited or deleted. Production has no search and no priority scoring.
- The item picker is a search box with a list of buttons, not an ARIA combobox, and shows at most 20 matches.
- Urgency labels are computed when orders are fetched, so they do not change at midnight in Kuala Lumpur until the list is refreshed.
- Single-process SQLite, with no multi-instance deployment story and no hosting configuration.

## What I learned

There are two different things in this repository. The **submitted production-order tracker** was the take-home: a list of production orders with a status and a due date, which a supervisor moves forward. The **sales-to-production-to-delivery workflow** (the sales screen, make-to-order production, and delivery) was added later. They are different things, and only the first was what I submitted.

These are my own observations. I do not know the hiring team's reasoning.

- I did not advance after the take-home.
- I researched the company's workflow too late.
- In the original documentation, the agent handoffs were easier to see than my own reasoning and checks.
- Early follow-up work improved the tracker, but it did not address the product-fit gap.

## Documentation

- [docs/api.md](docs/api.md): endpoints, error codes, and how each rule is enforced.
- [docs/design.md](docs/design.md): architecture, design choices, assumptions, and what would justify scaling changes.
- [docs/testing.md](docs/testing.md): what each automated test covers, how to run the browser tests, and the scripted runs.
- [docs/engineering-readiness.md](docs/engineering-readiness.md): scope, verification evidence, architectural limitations, and controls deliberately not built.
- [docs/third-party-notices.md](docs/third-party-notices.md): dependency licence review and when a notice would be required.
- [SECURITY.md](SECURITY.md): supported version and how to report a vulnerability.

## AI assistance

Built with AI assistance.

## License

[MIT](LICENSE).
