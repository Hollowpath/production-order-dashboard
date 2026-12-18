# Engineering readiness

What this project is scoped to do, what evidence exists for its quality, and what it deliberately does not do. Nothing here claims more than the repository shows. Development has ended, and this is a secondary repository: the gaps below are recorded, not planned.

## Scope

- A local demonstration built and run by one person. No production traffic, no real users, no service-level commitment, and no hosting.
- It began as a take-home: a production-order list with a status and a due date. A sales-order screen, make-to-order production, and delivery records were added afterward. The [README](../README.md#what-i-learned) says which part was submitted and what I took from the outcome.
- Intended workload: one person, on one machine, with one API process and one SQLite file. No capacity figure is established, and none is claimed.
- Out of scope: authentication and authorization, multi-user or multi-instance operation, hosting and deployment, inventory reservation or deduction, shipping, invoicing, editing or cancelling orders, and bills of materials or scheduling. See [Limitations](../README.md#limitations).

## Data

- All data is **synthetic**: the seeded production orders, items, customers, and sales orders. The API is unauthenticated, so do not put real customer, staff, or commercial data in it.
- The API listens on `127.0.0.1` only (`server/src/config.ts`). The Vite dev server proxies `/api` to it. Neither is configured for network access.
- The only configuration is the optional `PORT` and `DATABASE_PATH` environment variables ([.env.example](../.env.example)). The repository holds no secrets, and none are needed.
- The SQLite file is local (`server/local-data/`, untracked). There is no backup, retention, export, or deletion process.

## Evidence policy

- Documentation states only what was inspected in the code or in a run that can be repeated. If something was not checked, it is not claimed.
- Claims about checks name the command, date, and commit. The README separates what I checked by hand from what Claude Code scripted, and lists what was **not** verified. That separation is kept.
- There is no CI in this repository (no `.github/workflows`), so every result below is a local run, not an independent one.

## Verification evidence

Re-run on **18 December 2026** by Claude Code, on a clean working tree at commit `746970e` (Windows 11, Node.js v24.21.0, npm 11.19.0). These are the commands the README documents.

| Command                                  | Result                                                                                                                                                                                                    |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run verify`                         | Passed end to end: Prettier format check, ESLint, typecheck (server, client, and e2e projects), **136 Vitest tests in seven files, all passing**, then the production build of the server and the client. |
| `npm run test:e2e`                       | **Five Playwright tests passed in Chromium** (about 25 s), on the isolated stack described in [testing.md](testing.md#running-the-browser-tests).                                                         |
| `npm audit`                              | 0 vulnerabilities, against the advisory database on that day.                                                                                                                                             |
| Test count per file (Vitest JSON report) | 12 open queue, 50 orders, 5 order unit, 17 production link, 24 sales, 13 seed, 15 urgency unit. These match the inventory in [testing.md](testing.md#backend-tests-npm-test-vitest--supertest).           |

What these runs do not show:

- The browser suite is Chromium only, on a 390 px viewport for the mobile checks. No other browser, real device, or screen reader was used.
- The stale-order `409` in the UI and a failed list refresh after a delivery have no automated test (see the README's "Not verified" list).
- There are no client unit tests, no load or soak tests, no mutation testing, and no coverage measurement.
- The per-file counts and totals were compared with the documentation; the individual test descriptions in `docs/testing.md` were not re-read against each test body.
- The manual checks and the earlier scripted Chromium runs described in the README and `docs/testing.md` were not repeated for this document. Those scripts are not in the repository.

## Architectural limitations

These follow from the design in [design.md](design.md) and are accepted for a demonstration of this scope.

- **No authentication, authorization, or audit trail.** Anyone who can reach the API can read and change every record. Safety rests on loopback binding alone.
- **Single process, single SQLite file.** The conditional `UPDATE` and `INSERT … SELECT` statements and the `UNIQUE` indexes make concurrent requests within that one process safe (tested with concurrent requests). Two API instances sharing a file, or a network filesystem, were not considered.
- **No way to serve the production build.** `npm run build` produces `client/dist/` and `server/dist/`, but the API does not serve the client. The server's `start` script runs only the compiled API, and nothing serves the built client. The documented way to run the dashboard is `npm run dev`. There is no Dockerfile, hosting configuration, or CI pipeline.
- **No schema rollback.** Migrations are forward-only SQL strings applied in order, with the version kept in SQLite's `user_version`. There is no downgrade path and no migration test against a database from an earlier release.
- **Soft consistency between the screens.** A production order and a sales order are linked in one direction (the production order stores its source). Production orders cannot be edited or deleted, so the link cannot dangle, but the rules live in the sales service rather than a shared domain model.
- **Offset pagination and a fixed page size.** The dashboard uses the API default of 50 and has no pager or search on the sales screen. Rows can shift between pages if records are added meanwhile.
- **Fixed business time zone.** Urgency labels use `Asia/Kuala_Lumpur` and are computed when a list is fetched, so they do not change at midnight until the list is refreshed.
- **Limited request hardening.** Request bodies are capped at 10 kB, input is validated with Zod, and errors never include stack traces. There is no rate limiting, CORS configuration, security headers, or HTTPS, none of which a loopback-only demo needs.
- **Accessibility is partly checked.** The item picker is a search box with buttons, not an ARIA combobox. No screen-reader testing or accessibility audit was done.
- **Stock is informational.** No endpoint reserves, deducts, or validates stock against a quantity. This is a stated rule of the demo, not a defect.

## Dependency review

- **Licences.** Reviewed on 18 December 2026; see [third-party-notices.md](third-party-notices.md). No copyleft runtime dependency and no required notice for the repository as published.
- **Advisories.** `npm audit` reported 0 vulnerabilities on 18 December 2026, so no advisory has been assessed or accepted for this project. That is a point-in-time result.
- **Updates.** Dependabot alerts, security updates, and version-update pull requests are not configured (the repository has no `.github/dependabot.yml`). The lockfile is pinned to the versions the checks above ran against, and with development ended nothing refreshes it. Anyone reviving the project should expect the dependency set to age.
- **Native module.** `better-sqlite3` installs a prebuilt binary where one exists and otherwise compiles with node-gyp (see the [README](../README.md#run-it-locally)). That is the likeliest source of install trouble on a new platform or Node version.

## Controls deliberately not built

This is an intentionally local, discontinued demonstration. Running it on your own machine, with synthetic data or your own throwaway data, needs none of the controls below. Each is listed with the change that would make it worth building, and none is a requirement for ordinary local use or reuse.

| Control                                       | Worth building if                                                            | Today                               |
| --------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------- |
| Authentication, roles, and an audit log       | The API is bound to a network interface or the data is anyone's but your own | Not built; loopback binding only    |
| Hosting, HTTPS, rate limiting, backups        | It is deployed anywhere, or holds data worth keeping                         | Not built; no hosting configuration |
| Automated CI (verify and browser tests)       | The code is changed again or accepts contributions                           | Not built; checks are run by hand   |
| Dependency alerts and update pull requests    | The project is revived, or a build is distributed                            | Not configured                      |
| Client unit tests and cross-browser tests     | Further UI work is done                                                      | None; Chromium-only browser tests   |
| Accessibility audit and screen-reader testing | The UI is offered to users other than its author                             | Not performed                       |
| Load tests and a capacity figure              | A capacity claim is wanted                                                   | None; no capacity is claimed        |

## Review cadence

Development has ended, so this file is revisited only if the project is revived or a check is repeated. Update the evidence table with the date, commit, and command; do not delete the history of what was claimed.
