# AI Usage Log

This log records how AI assistance was used on this project. Prompts are quoted exactly as supplied. Output excerpts are short, verbatim selections from Claude Code's replies, plus two excerpts from Codex (C1, C2). Anything not supplied is marked **missing** rather than reconstructed.

## Roles

| Who         | Contribution                                                                                                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Owner       | Directed the work; declined a bundled smoke-test-and-cleanup command (entry 4); performed the manual browser walkthrough with synthetic data; verified numeric quantity by creating Order 9 with quantity 5. |
| Codex       | Drafted the prompts below and inspected the actual files; inspected the pagination retry in source.                                                                                                          |
| Claude Code | Implemented the code, tests, and documentation edits; ran and reported `npm run verify`, HTTP smoke checks, and later Playwright Chromium checks. It could not use the Chrome extension.                     |

The role attributions above are as stated by the owner. Claude Code did not observe Codex's work or the owner's browser checks directly.

## Redactions and omissions

- Machine paths, tool and account context, and raw terminal output were omitted from all excerpts.
- The quoted prompts needed no redaction: none contained paths, credentials, or personal data.
- The initial Codex request (C1) has five redactions, all marked in the quoted text:
  - three absolute local reference paths, each replaced with `[LOCAL PATH REDACTED]` before the request was supplied to this log;
  - the link to the assessment brief, replaced with `[ASSESSMENT LINK REDACTED]`;
  - the parenthetical giving the exact receipt and target dates, replaced with `[APPLICATION DATES REDACTED]`.

  The link and dates were checked: they appear nowhere else in this log or the README. The rest of the request is preserved as supplied. It still names the role applied for.

- No credentials were present in the material used for this log.
- Claude Code messages were counted from the conversation: the six messages below, plus the log pass (entry 7), the correction pass (entry 8), the Codex-material pass (entry 9), the disclosure closeout (entry 10), the final cleanup addendum (entry 11), the three Playwright-related messages (entries 12 to 14), and the row-action alignment message (entry 15).

## Codex entries

The Codex wording below is quoted exactly as supplied by the owner. Only the planning excerpt (C1) and the source-review excerpt (C2) were supplied; the full Codex replies were not, so everything else about Codex's work is the owner's summary and is labelled as such.

### C1. Planning and prompt drafting

**Initial Codex request (as supplied).** Three absolute local reference paths were replaced with `[LOCAL PATH REDACTED]`, the link to the assessment brief with `[ASSESSMENT LINK REDACTED]`, and the parenthetical giving the exact receipt and target dates with `[APPLICATION DATES REDACTED]`. Nothing else was altered.

> Help me prepare the SuDu AI Full Stack Engineer take-home. I applied for the full-time role. Use the brief they sent even though it uses “Senior” in places. The brief is at [ASSESSMENT LINK REDACTED]. It allows and encourages AI assistance, estimates 4–6 hours, and gives five days from receipt [APPLICATION DATES REDACTED]. This is an assessment. Help me produce a polished, honest submission that reflects my judgment and that I can explain confidently.
>
> Use these three projects as read-only references for my actual working style:
>
> - [LOCAL PATH REDACTED]
> - [LOCAL PATH REDACTED]
> - [LOCAL PATH REDACTED]
>
> First inspect the projects' READMEs, tracked documentation and reports, layout, and representative implementation choices. Extract concrete conventions with evidence. Carry forward the useful parts at this project's scale. Keep private agent instructions, scratch notes, logs, secrets, personal data, machine paths, and unrelated files out of the assessment repository. Inspect public-facing files and staged changes before publication. Keep the required AI Usage Log accurate, with exact task prompts, relevant outputs, and what I actually adopted, changed, or verified. Choose relevant output excerpts that show decisions and verification. If a prompt contains sensitive material, flag it before publication and disclose any redactions. Do not fabricate personal contributions, usage, or results.
>
> Use our normal division of work. Codex reads, scopes milestones, and writes copy-paste prompts. Claude Code implements each bounded milestone, runs the checks, reports changed files and actual results, and stops. I bring the report back. Codex independently inspects the real workspace diff and whether Claude’s evidence supports it, then gives a correction prompt or the next milestone. Use Claude’s reported test results and do not rerun tests just to duplicate them. During review, edit only if I ask. Keep Codex calls focused to conserve credits.
>
> For UI/UX, choose one identifiable designer’s philosophy or body of work as the reference, explain why it fits a manufacturing order dashboard, and translate it into a few concrete choices for table readability, status, forms, feedback, and accessibility. Keep the design original, practical, and free of generic AI dashboard decoration. Use one coherent reference.
>
> Brief essentials: Vue dashboard with an order list (ID, product, quantity, status, due date), create form, and status change action. Node REST API with GET and POST /api/orders and PATCH /api/orders/:id, input validation, and persistent storage. Vue 3, Express, and SQLite are reasonable defaults. Include at least two backend unit tests, schema or seed material, and README sections covering setup, technical choices, architecture, scaling and possible future separation into services, assumptions, testing strategy, a nontechnical paragraph about how the feature supports their automation goal, and the AI Usage Log. Treat auth, priority scoring, and hosting as optional. Public GitHub repository is the final deliverable, but wait for my approval before publishing or sending anything. Use an isolated project directory for implementation.
>
> Start by reviewing the three references and distilling my style, then propose the single UI/UX reference and give me the first Claude Code prompt. Do not implement the app yourself in this first pass.

**Exact planning excerpt (Codex):**

> Use Dieter Rams as the single reference. His emphasis on usefulness, understandability, unobtrusiveness, thoroughness, and “less, but better” fits a manufacturing tool: operators need fast scanning and reliable actions, not decorative dashboard theatre.

**Adopted:** the Dieter Rams reference is the one named in the dashboard prompt (entry 3) and used for the README design note. Per the owner, the owner sent the prompts Codex drafted to Claude Code (entries 1–7). The full Codex reply to this request, including its distillation of the three reference projects and the text of the first Claude Code prompt, was not supplied, so it is missing here.

### C2. Source review of the actual files

- **Review inputs:** the Claude Code reports quoted in the entries below, as the owner brought them back to Codex. The material supplied to this log does not say whether each was pasted as text or as a screenshot, so that is not asserted. Codex also inspected the real workspace files those reports described.
- **Exact source-review excerpt (Codex), from the dashboard review:**

  > I also found that “Try again” after a failed Next or Previous request reloads the last successful page instead of retrying the page the user requested.

- **Other review outputs:** missing. Only the excerpt above was supplied. The findings listed in the entries below are the owner's summary, not Codex's own text.
- **Outcomes (per the owner's summary):**
  - Codex identified missing isolated unit tests, the Node engine mismatch, and the missing API loopback binding. These led to the corrections in entry 2. Codex then inspected the fixes.
  - Codex inspected the client source and identified the numeric quantity crash and the failed-page retry targeting the last successful page. These led to the fixes in entry 5. Codex then inspected the fixes.
- **Verification:** the owner verified numeric quantity in the browser. The pagination retry was inspected in source only, not in a browser.

## Claude Code entries

### 1. Milestone 1: scaffold and backend API

**Prompt (exact):**

> Implement milestone 1 of the SuDu AI Production Order Dashboard assessment: create the isolated project and complete the persistent backend vertical slice. Stop after this milestone and report results for independent review.
>
> Create a new sibling directory named `sudu-production-order-dashboard`. Do not inspect, modify, copy from, initialize Git inside, or otherwise touch any existing sibling project.
>
> Outcome for this milestone:
>
> 1. Create a small npm-workspace TypeScript repository with:
>    - `client/`: Vue 3, Vite, TypeScript, and Pinia scaffold only. It only needs to build and show a minimal neutral placeholder in this milestone.
>    - `server/`: Express, TypeScript, SQLite, Zod, Vitest, and Supertest.
>    - Root scripts that make the expected developer workflow obvious: development, formatting check, lint, typecheck, tests, and production build. Prefer one root command for the normal verification set.
> 2. Implement the backend API:
>    - `GET /api/orders`
>    - `POST /api/orders`
>    - `PATCH /api/orders/:id`
>    - Order fields: integer ID, product name, positive integer quantity, status, due date, created timestamp, and updated timestamp.
>    - Status values: `PENDING`, `IN_PROGRESS`, and `COMPLETED`.
>    - New orders start as `PENDING`.
>    - Permit only forward transitions: `PENDING -> IN_PROGRESS -> COMPLETED`; completed orders are terminal.
>    - PATCH accepts an explicit target `status`, not an ambiguous toggle.
>    - Product names are trimmed, non-empty, and sensibly length-limited.
>    - Due dates use a real `YYYY-MM-DD` calendar date. Do not reject past dates: existing or newly entered overdue work must remain representable.
>    - Reject unknown request fields.
>    - Return appropriate 201, 200, 400, 404, 409, and safe 500 responses.
>    - Use one consistent JSON error shape: `{ "error": { "code": "...", "message": "...", "details": [...] } }` where `details` is present for field-specific validation failures.
>    - Do not expose stack traces or database details.
> 3. Persistence:
>    - Use SQLite through a small repository boundary; route handlers should not contain SQL.
>    - Include committed schema or migration material and deterministic synthetic seed data.
>    - Add database constraints for positive quantity and allowed status values.
>    - Add useful indexes for the documented list ordering or future filtering.
>    - Store the runtime database in an ignored local-data directory. Do not commit generated database, journal, coverage, build, environment, log, or editor files.
>    - Make database location configurable so tests can use an isolated temporary or in-memory database.
> 4. List behavior:
>    - Return a stable order, prioritizing due date and then ID.
>    - Implement bounded pagination now if it remains straightforward: default 50, maximum 100, with `limit` and `offset`, returning items plus pagination metadata. If this causes disproportionate complexity, omit it and state that decision in the report rather than half-implementing it.
> 5. Tests:
>    - Add focused backend tests covering at least:
>      - valid creation and persistence;
>      - rejection of zero, negative, fractional, and nonnumeric quantities;
>      - rejection of an impossible calendar date and unknown fields;
>      - a valid status transition;
>      - an invalid or repeated transition returning 409;
>      - an unknown order returning 404.
>    - Use isolated test databases and deterministic assertions.
>    - Tests should exercise behavior, not private implementation details.
> 6. Documentation:
>    - Add a concise README skeleton containing: project purpose, current milestone status, setup/run commands, API summary, technical choices, architecture, assumptions, testing strategy, scaling/future service separation, nontechnical automation-goal paragraph, current limitations, and an `AI Usage Log` heading.
>    - Fill only sections supported by this milestone. Clearly mark the Vue dashboard as not yet implemented.
>    - Under `AI Usage Log`, do not invent the AI response or claim this milestone was independently verified. Add a clearly marked pending entry identifying this prompt as “Claude Code milestone 1”; state that the exact prompt, a relevant output excerpt, and adoption/verification notes will be completed after review.
>    - Do not write local machine paths, private instructions, secrets, credentials, personal data, hidden scratch notes, or unrelated project information into the repository.
>    - Do not claim tests pass unless you actually ran them successfully.
>
> Scope constraints:
>
> - Do not implement authentication, authorization, priority scoring, hosting, AWS, Docker, background jobs, WebSockets, service decomposition, or production deployment.
> - Do not style or build the real dashboard yet.
> - Prefer small feature-oriented modules and explicit names over a framework-heavy architecture.
> - Do not add abstractions without a present use.
> - Use synthetic manufacturing examples only.
> - Do not run Git commands or publish anything.
>
> Validation:
>
> - Install dependencies.
> - Run the root formatting check, lint, typecheck, backend tests, and production build.
> - Fix failures within this milestone.
> - Do not add or weaken checks merely to make them pass.
>
> When finished, stop and report:
>
> 1. The completed outcome.
> 2. Changed files grouped by root, server, client, tests, and documentation.
> 3. Important design decisions or deviations, especially whether pagination was included.
> 4. Every validation command actually run and its exact result, including test counts.
> 5. Any warnings, failures, or unverified assumptions.
> 6. A short “AI Usage Log excerpt candidate” containing only the most relevant decisions and actual verification results from your response. Do not claim that the excerpt was adopted until Codex and the owner review the real diff.

**Output excerpt (verbatim):**

> Milestone 1 is done: the backend API is complete and persistent, and the client is a placeholder scaffold. I stopped here as asked. `npm run verify` passes end to end, and I did not run any Git commands.

**Adopted / changed / verified:** Claude Code reported its `npm run verify` run passing with 51 backend tests. Codex's review then found three problems, which entry 2 corrected, so the milestone was adopted with changes, not as delivered (see C2; the review wording itself is missing).

### 2. Corrections: unit tests, Node 24, loopback binding

**Prompt (exact):**

> Make three targeted corrections in the assessment project:
>
> 1. Add two isolated backend unit tests. Test that the create-order schema rejects an invalid quantity, and that the order service rejects a skipped status transition using a fake repository and leaves it unwritten. Use neither HTTP nor SQLite in these unit tests. Keep the existing integration tests.
> 2. Align the root Node engine, lockfile metadata, and README on Node 24, the version tested. Preserve the locked dependency versions. Briefly document the native SQLite install fallback if a prebuilt binary is unavailable.
> 3. Bind the API to `127.0.0.1` and use the same address in the Vite API proxy.
>
> Run `npm run verify` once after the corrections. If possible, start the dev stack and confirm a GET to `/api/orders` through Vite returns a successful paginated response using an isolated database. Keep dashboard work and Git actions out of this correction.
>
> Stop and report only the changed relative paths, commands and actual results, unit and integration test counts, and anything left unverified.

**Output excerpt (verbatim):**

> Vite binds to `localhost` rather than `127.0.0.1`. A request to `http://127.0.0.1:5173` failed, while `http://localhost:5173` worked.

**Adopted / changed / verified:** Claude Code reported 56 passing tests (5 unit, 51 integration) and a successful HTTP check through the Vite proxy against an isolated database. It also reported that its first verify run happened before the new unit test file existed, so verify ran twice. Per the owner's summary, these corrections came from Codex's review (missing unit tests, Node engine mismatch, loopback binding), and Codex inspected the fixes (C2). The README documents the localhost/127.0.0.1 difference as a limitation.

### 3. Dashboard

**Prompt (exact):**

> Replace the Vue placeholder with the Production Order Dashboard. Read the existing API contract and client scaffold. Keep the backend contract unchanged.
>
> - Use Pinia for orders, pagination, and request state. Load orders through relative `/api` URLs. Show Order ID, Product Name, Quantity, Status, and Due Date. Keep server ordering and provide Previous/Next controls using the returned pagination metadata.
> - Add a create form with labelled product name, whole-number quantity, and native date inputs. Preserve entries on failure, show API field errors beside their inputs, and focus the first invalid field. After success, refresh the list and confirm the new order ID even if the order falls outside the visible page.
> - Show “Start order” for Pending and “Complete order” for In Progress. Send the explicit target status in PATCH. Completed orders have no action. Block repeat clicks while pending, show failures by the row, and let the user refresh after a 409. Treat due dates as calendar dates without timezone conversion.
> - Use Dieter Rams’s emphasis on usefulness and clarity. Give the table visual priority, right-align quantities, use restrained text-labelled statuses and one clear primary action. Use semantic markup, visible keyboard focus, a labelled keyboard-scrollable table region on narrow screens, and announced loading, empty, error, and success states. Keep the form usable on mobile. Use existing dependencies and plain CSS.
> - Keep this milestone to the dashboard. Leave Git, publication, and final README work for later.
>
> Run `npm run verify` on the finished changes. If browser access is available, smoke-test list, create, and status change at `http://localhost:5173` with an isolated seeded database, and check narrow-width layout and keyboard navigation. Stop any dev processes you started.
>
> Stop for review. Report only changed relative paths, commands with actual results, browser checks actually performed, and any material deviations or gaps. Keep the report short enough to use as an AI Usage Log excerpt.

**Output excerpt (verbatim):**

> The dashboard replaces the placeholder and `npm run verify` passes. I could not exercise it in a browser, so the layout, keyboard and screen-reader behaviour have not been checked in a browser.

**Adopted / changed / verified:** Claude Code reported `npm run verify` passing. It did no browser checks. Codex inspected the client source and identified the numeric quantity crash and the failed-page retry targeting the last successful page. Claude fixed both (entry 5), and Codex inspected the fixes. The owner performed the browser walkthrough (see Testing in the README) and verified numeric quantity in the browser. The pagination retry was inspected in source only.

### 4. Separate smoke checks from cleanup

**Context:** Claude Code's first attempt bundled HTTP smoke checks and process cleanup in one shell command. That command also proposed deleting the temporary database. The owner declined it and sent this message. Claude Code later reported leaving the temporary database in place.

**Prompt (exact):**

> Run the smoke checks separately from cleanup. Confirm Vite and the API are the instances you started for this project and are using the isolated test database before sending POST or PATCH requests. Use the order ID returned by POST for PATCH instead of hard-coding 9. Stop only the dev processes you started using their session handles, and leave the temporary database in place. Report curl results as HTTP smoke checks and say whether you exercised the dashboard in a browser.

**Output excerpt (verbatim):**

> A valid POST returned 201 with `id` 9, and I used that returned ID for the PATCH.

**Adopted / changed / verified:** Claude Code confirmed both listeners belonged to this project before any write, ran the checks, used the returned ID, and reported them as HTTP smoke checks (not a browser test). It had no session handles, because it started the stack from a subshell. It stopped only the process tree it identified by command line and left the temporary database in place. This was a deviation from the prompt's "session handles" wording.

### 5. Two client bug fixes

**Prompt (exact):**

> Fix two client bugs only:
>
> 1. Handle the quantity input as a number or an empty value, consistent with Vue’s numeric `v-model`. Submit a JSON number for entered values and preserve the field error and focus behavior for missing or invalid quantities.
> 2. Make “Try again” retry the failed page offset. Preserve the displayed page and range until the requested page loads successfully.
>
> Run `npm run verify` once. If browser access works, verify creation by typing a positive integer in the form and submitting it. Also submit with quantity blank and check the inline error, retained inputs, and focus. If browser access is unavailable, report that and stop. Keep the backend, dependencies, and Git state unchanged.
>
> Report only changed relative paths, actual check results, and what remains unverified.

**Output excerpt (verbatim):**

> I could not run the browser checks because the Chrome extension is not connected, so I stopped there as you asked.

**Adopted / changed / verified:** Claude Code reported `npm run verify` passing (its first attempt ran from the wrong directory and failed with a missing script; it re-ran from the root). The owner verified numeric quantity in a browser by creating Order 9 with quantity 5, and observed the blank-quantity error with other inputs preserved. Per the owner's summary, Codex found both bugs (numeric quantity crash and failed-page retry) and inspected the fixes (C2); its exact wording on the retry bug is quoted in C2. The pagination retry was inspected in source only and remains unverified in a browser.

### 6. README finalization

**Prompt (exact):**

> Finalize README.md for the SuDu AI assessment using the current code as the source of truth. Update the setup and project status, summarize the three API endpoints and architecture, explain the technical choices and assumptions, and describe what would justify pagination changes, PostgreSQL, or a separate service. Include a short nontechnical paragraph connecting the dashboard to SuDu AI’s automation goal without claiming measured savings.
>
> In Testing, distinguish Claude’s reported `npm run verify` result (5 backend unit tests and 51 integration tests) from the owner’s manual browser checks with synthetic data. The owner observed the seeded list, a blank-quantity error with other inputs preserved, successful creation with quantity 5, both status changes, Completed still visible after reload, the narrow layout, and visible keyboard focus on the table. Leave narrow-width keyboard scrolling, pagination retry in the browser, and screen-reader announcements unverified.
>
> Keep the `AI Usage Log` heading and prepare it for the exact prompts and relevant excerpts the owner supplies. Use only the transcript text supplied. Flag missing entries and sensitive fragments for review. Attribute implementation, review, and manual checks to whoever actually performed them.
>
> Make documentation changes only. Run a formatting check on the changed documentation, then stop. Report changed paths, the check result, and any missing log material. Keep app code and Git state unchanged.

**Output excerpt (verbatim):**

> you supplied no prompts or excerpts this turn, so the heading is kept with a clearly marked incomplete status. Nothing was quoted or reconstructed from memory.

**Adopted / changed / verified:** documentation only; Claude Code reported a passing Prettier check on `README.md`. It added two "not verified" items the prompt did not name (multi-page Previous/Next and the 409 row-error flow) and flagged them for the owner to delete if they were in fact checked. Codex then spotted inaccurate prompt authorship and review attribution, the missing browser confirmation for numeric quantity, the "only place that contains SQL" wording, and the missing design credit. Entry 7 addressed those points.

### 7. This final log pass

**Prompt (exact):**

> Finish the AI Usage Log using the supplied transcript. Include Codex’s planning and source review, the six confirmed Claude Code messages, and this final log pass. For each interaction, quote the exact prompt where supplied, select a short verbatim output excerpt, and state what was adopted, changed, or verified. Mark unavailable wording or output as missing. Disclose any redactions and omit machine paths, credentials, personal data, and unrelated tooling output.
>
> Credit the owner with directing the work, declining the bundled cleanup command, and performing the manual browser walkthrough. Credit Codex with drafting prompts and inspecting the actual files. Credit Claude Code with implementation, documentation edits, and the automated and HTTP checks it reported. The owner verified numeric quantity by creating Order 9 with quantity 5. Pagination retry was inspected in source and remains unverified in a browser.
>
> In the README, clarify that order queries live in the repository module and schema SQL lives in migrations. Add a short design note linking Dieter Rams’s principles to the readable table, restrained action styling, and text-labelled statuses. Keep the README scannable. If the transcripts are long, put them in `docs/ai-usage-log.md` and link it from the README’s `AI Usage Log` section.
>
> Change documentation only. Run the formatting check on the changed files. Stop and report changed paths, the actual check result, and any remaining evidence gaps. Leave Git and publication alone.

**Output excerpt (verbatim, from the report for this pass):**

> The AI Usage Log now has its own page and the README links to it. Prettier reports both changed files clean (`npx prettier --check README.md docs/ai-usage-log.md`, exit 0).

**Adopted / changed / verified:** documentation-only changes to `README.md` and this file. Claude Code reported the Prettier check above as passing. Codex then caught the inaccurate claim about the declined deletion command, a truncated excerpt presented as verbatim, missing Codex material, and joined gap bullets. Entries 8 to 10 record the passes that addressed them.

### 8. Documentation correction pass

**Prompt (exact):**

> Make a documentation-only correction to README.md and docs/ai-usage-log.md.
>
> - Entry 4: the declined command proposed deleting the temporary database. Claude later reported leaving it in place.
> - Entry 1: replace the truncated “verbatim” excerpt with a complete, exact sentence from the original report. Check the other excerpt labels against the supplied reports.
> - Fill Entry 7 with an exact excerpt from the report just supplied, including the reported Prettier result.
> - Fill the Codex entries from the supplied chat text. Mark any unavailable exact prompts as unavailable. Disclose redaction of local paths in the initial Codex request.
> - Record the source-review outcomes: Codex identified missing isolated unit tests, the Node engine mismatch, and API loopback binding, then inspected the fixes. Codex also found the numeric quantity and failed-page retry bugs and inspected their fixes. The owner verified numeric quantity in the browser. Pagination retry was checked in source only.
> - Adjust the README’s log description so it accurately reflects any remaining gaps. Leave the existing browser verification limits in place.
>
> Run Prettier’s check on the two documents. Stop and report only the result and any remaining gaps. Leave app code, Git, and publication unchanged.

**Output excerpt (verbatim):**

> Both documents now pass Prettier (`npx prettier --check README.md docs/ai-usage-log.md`, exit 0).

**Adopted / changed / verified:** Claude Code reported the Prettier check above as passing. The pass corrected the deletion wording and the entry 1 excerpt, fixed the other excerpt labels, and added the Codex outcomes from the owner's summary. The prompt asked for the Codex entries to be filled from supplied chat text, but none was supplied in that message, so the Codex wording was still missing after this pass.

### 9. Codex material and gap bullets

**Prompt (exact):**

> Edit README.md and docs/ai-usage-log.md only. Add the supplied initial Codex request and Codex excerpts, and disclose the three path redactions. For source review, identify the Claude reports as the material Codex reviewed. Quote exact user messages where supplied and label any missing wording honestly. Record the previous correction pass and its reported Prettier result. Split the joined bullets in Remaining evidence gaps, then run Prettier’s check on both documents. Leave Git and app files unchanged. Report only the result and any remaining gaps.

**Output excerpt (verbatim):**

> Prettier passes on both documents (`npx prettier --check README.md docs/ai-usage-log.md`, exit 0). I edited only `README.md` and `docs/ai-usage-log.md`, and ran no Git commands.

**Adopted / changed / verified:** Claude Code reported the Prettier check above as passing. The Codex request and excerpts were not in that message, so Claude added no Codex wording, identified the Claude reports as Codex's review input, split the joined bullets, and said what was missing. The next message supplied the C1 transcript and the two Codex excerpts (entry 10).

### 10. Disclosure closeout

**Prompt (exact).** The message also carried the C1 request and the two Codex excerpts as source material. They are reproduced in C1 and C2 above and are not repeated here. The instructions were:

> Update `docs/ai-usage-log.md` and, if needed, its summary in `README.md`. The source material is included below.
>
> For C1, replace the missing initial request with the transcript below. Preserve its wording and disclose that the three absolute local reference paths were replaced with `[LOCAL PATH REDACTED]`. Add the exact planning excerpt below.
>
> For C2, add the exact source-review excerpt below. Keep the Claude reports identified as review inputs. Where the interaction consisted of the owner pasting a report or screenshot, describe that input accurately. Quote exact text only where available.
>
> Update the adoption and review notes with these findings:
>
> - Dashboard: Codex inspected the client source and identified the numeric quantity crash and the failed-page retry targeting the last successful page. Claude fixed both, and Codex inspected the fixes. The owner verified numeric quantity in the browser. Pagination retry was inspected in source only.
> - README and log: Codex spotted inaccurate prompt authorship and review attribution, the missing browser confirmation for numeric quantity, the “only place that contains SQL” wording, and the missing design credit. The next pass addressed those points. Codex then caught the inaccurate claim about the declined deletion command, a truncated excerpt presented as verbatim, missing Codex material, and joined gap bullets. Later passes corrected the deletion wording, excerpt and bullets. This pass supplies the missing C1 transcript and two Codex excerpts.
> - Previous documentation pass: use this exact output excerpt from the report: “Prettier passes on both documents (npx prettier --check README.md docs/ai-usage-log.md, exit 0). I edited only README.md and docs/ai-usage-log.md, and ran no Git commands.”
>
> Keep the existing browser verification limits. Record this prompt as the disclosure closeout, with its output pending until the check runs. Run `npx prettier --check README.md docs/ai-usage-log.md`, then report the actual result and any remaining factual gaps. Change documentation only. Leave Git and publication unchanged.

**Output excerpt (verbatim):**

> `npx prettier --check README.md docs/ai-usage-log.md` passes (exit 0). I changed only those two files and ran no Git commands.

**Adopted / changed / verified:** this pass added the C1 transcript with its redaction disclosure, the two exact Codex excerpts, the review findings above, and entries 9 and 10. Claude Code reported the Prettier check above as passing.

### 11. Addendum, 2026-12-01: final cleanup

**Instruction (exact):**

> Edit README.md and docs/ai-usage-log.md only. In the C1 prompt, replace the Lark URL with `[ASSESSMENT LINK REDACTED]` and the parenthetical with the exact receipt and target dates with `[APPLICATION DATES REDACTED]`. Disclose both redactions alongside the three path redactions. Check whether the same details appear elsewhere in the log.
>
> Replace Entry 10’s pending output with this exact excerpt from the report: “npx prettier --check README.md docs/ai-usage-log.md passes (exit 0). I changed only those two files and ran no Git commands.”
>
> Remove the resolved pending-output note. Say that relevant Codex excerpts are included and preserve the actual browser verification limits. Record this final cleanup instruction as a dated addendum without a pending-output placeholder. Run Prettier’s check on both files and report the result. Leave Git and application code unchanged.

**What changed:** the C1 link and dates were redacted and disclosed in Redactions and omissions and in C1; a search found the same details nowhere else in the log or README; entry 10's output was filled in; and the gap notes below were updated.

### 12. Playwright review of the dashboard

**Prompt (exact):**

> Run a focused Chromium Playwright review of the Production Order Dashboard. Use a fresh synthetic SQLite database. Use Playwright if available, or set it up in a disposable directory outside the repo. If setup is blocked, report the blocker and stop.
>
> 1. At desktop width, submit with Quantity blank. Verify the inline error, retained product and date, and focus on Quantity. Type 5, create the order, then start and complete it. Reload and verify it still shows Completed.
> 2. At about 390 px wide, check that form controls fit, keyboard focus is visible, and the table can be scrolled horizontally with the keyboard to reach Due date and Action without scrolling the whole page sideways.
> 3. With a temporary fixture of more than 50 orders, make the next-page request fail once. Check that the current rows and range stay visible, then click Try again and verify it requests and displays the intended next page.
>
> Report pass, fail, or untested for each scenario, plus up to three concrete usability findings with reproduction steps. Label screen-reader behavior untested unless you actually used one. Keep test scripts and screenshots outside the repo, stop only processes you started, and leave source, docs, dependencies, and Git unchanged. Skip the backend suite. Stop after reporting.

**Output excerpt (verbatim):**

> I ran scenarios 1 and 3 against the dashboard in Chromium and both passed. Scenario 2 failed: the page itself scrolls sideways at 390 px.

**What Claude Code ran and reported:** Playwright with Chromium against a fresh synthetic database, with the scripts kept outside the repository. Scenarios 1 (create and status flow) and 3 (failed next-page request, then Try again) passed. Scenario 2 (390 px) failed because the document was 654 px wide in a 390 px viewport, even though the table region itself could be scrolled by keyboard. It reported three findings: the page-level sideways overflow, focus dropping to the page body after a row action or Try again, and a load error that does not name the page that failed. It did not use a screen reader.

**Adopted / changed / verified:** the first two findings led to code changes (entry 13). The third (generic error copy) was deliberately left unchanged, as entry 13's prompt instructs. Screen-reader behavior stayed untested.

### 13. Fix 390 px overflow and row-action focus

**Prompt (exact):**

> Fix the two UI issues from your Playwright report. Reuse your existing scripts and isolated database setup outside the repo.
>
> 1. At 390 px, contain horizontal scrolling in the table region. Try giving `.table-scroll` a positioned containing block. Preserve screen-reader-only labels and visible focus. Verify that the document scroll width equals the viewport width, page `scrollX` stays zero, and Tab plus Right Arrow can still reveal Due date and Action. Avoid hiding overflow on the whole page.
> 2. Keep focus predictable after keyboard actions. After Start order, focus should land on that row’s Complete order button. After Complete order removes the button, move focus to a stable target such as the row or table region. After a successful Try again, focus the refreshed table or its heading. Use real Tab and Enter input in Playwright and verify the final focus target for each action.
>
> Leave the generic error copy and backend unchanged. Run the targeted Chromium checks and the project’s lint, typecheck, and formatting checks. Keep Playwright scripts and artifacts outside the repo. Skip the backend suite. Stop before changing docs, committing, or pushing.
>
> Report changed relative paths, exact check results, and anything still unverified. Include measured viewport and document widths before and after.

**Output excerpt (verbatim):**

> Both UI issues are fixed and the Chromium checks pass. Format check, lint and typecheck also pass, each with exit 0, and I skipped the backend suite.

**What changed and what was checked:** Claude Code gave `.table-scroll` a positioned containing block, so the screen-reader-only labels no longer widen the page, and it moved focus after row actions and Try again. Chromium checks reported the document width falling from 654 px to 390 px (equal to the viewport), page `scrollX` at zero, Due date and Action reachable by Tab and Right Arrow, and the final focus target as specified for Start order, Complete order, and a successful Try again. It also ran the format check, lint, and typecheck, and skipped the backend suite.

**Adopted / changed / verified:** both reported issues were fixed. The report named a remaining gap that led to entry 14: focus still dropped to the page body after keyboard use of Next and Previous.

### 14. Fix focus after Next and Previous

**Prompt (exact):**

> Fix focus after keyboard activation of Next and Previous. Preserve focus if the user has moved it elsewhere while the request is pending. When focus falls back to the page body, send it to the Orders heading on success or Try again on failure. Preserve the current rows and range when a request fails.
>
> Reuse the existing Playwright fixture. Verify with Tab and Enter that Next and Previous move focus to the heading on success, a failed Next moves focus to Try again, and a second failure returns focus to Try again. Run the format, lint, and type checks. Skip the backend suite.
>
> Keep the mobile overflow and row-action fixes intact. Leave docs, dependencies, and Git unchanged. Stop and report changed paths, actual results, and any remaining gaps.

**Output excerpt (verbatim):**

> Keyboard activation of Next and Previous now keeps focus predictable, and format, lint and typecheck all pass (exit 0). I skipped the backend suite and left docs, dependencies and Git alone.

**What changed and what was checked:** Claude Code reported that Next and Previous now restore focus only when it fell back to the page body, and that Next, Previous, and Try again all behave consistently. Chromium checks reported: focus on the Orders heading after a successful Next and Previous; focus on Try again after a failed Next and after a failed Previous, with the rows and range unchanged; focus staying on Try again after a second failure; and focus the user had moved to the Product name field during a pending request being preserved. It re-ran its earlier 390 px and row-action checks to show those fixes still held, then ran the format check, lint, and typecheck, and skipped the backend suite. It reported one case it first mis-tested: focus on a table button that disappears when the page changes falls to the heading, which it treated as correct.

**Adopted / changed / verified:** the focus gap from entry 13 was fixed as reported. These are Claude Code's own reported results; the material supplied to this log does not record the owner independently repeating them.

### 15. Row-action button alignment

**Prompt (exact):**

> Make a CSS-only change so Start order and Complete order share a minimum width and centered labels. Scope it to `.row-action`. Check that the labels fit, keyboard focus is still visible, and at 390 px the table scrolls within its own region while the page stays fixed horizontally. Report the file changed and what you actually checked. Leave dependencies and Git unchanged.

**Output excerpt (verbatim):**

> `.row-action` now has `min-width: 9rem` and `text-align: center`, so Start order and Complete order are the same width. The change is CSS-only, in `client/src/style.css`.

**What Claude Code checked and reported** (Chromium, synthetic data): both the Start order and Complete order buttons measured 144 px wide at desktop and phone (390 px) widths, with centered, single-line labels that fit. Keyboard focus stayed visible on both buttons. At 390 px the document stayed at the viewport width with no sideways page scroll, and the table region scrolled within itself by keyboard. It also ran Prettier's check on the stylesheet, which passed. It did not run lint, typecheck, the backend suite, or the production build.

**Adopted / changed / verified:** the change was a single `.row-action` rule in the stylesheet. These are Claude Code's own reported results; the material supplied to this log does not record the owner independently repeating them. The pending "Updating…" label state was not checked.

## Remaining evidence gaps

- The relevant Codex excerpts are included (one planning excerpt in C1, one source-review excerpt in C2). The full Codex replies are not, so the review findings in the entries are the owner's summary, not Codex's own text. The reply to the C1 request (its distillation of the three reference projects and the first Claude Code prompt) is also missing.
- Whether each Claude report reached Codex as pasted text or as a screenshot is not recorded.
- The five redacted details (three paths, the assessment link, and the application dates) cannot be recovered or checked from this log; the C1 request is otherwise as supplied.
- Claude Code's Playwright Chromium results (entries 12 to 14) are its own reports. The Playwright scripts and test artifacts are not in the repository or this log, so they cannot be re-run from here.
- Unverified: screen-reader behavior, browsers other than Chromium, mouse use after the focus changes, and the UI's 409 row-error flow.
- The 56 backend tests (5 unit, 51 integration) are the earlier baseline. The backend suite and production build were not re-run for the later UI fixes.
- The documentation passes that added entries 12 to 15 are not themselves logged.
- Claude Code's test, verify, and smoke-check results are its own reports; they were not independently re-run for this log.
