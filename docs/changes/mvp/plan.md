# Plan: building the Accountable MVP

This plan builds the MVP in `docs/intent.md` as `docs/spec.md` describes it, in eight phases. Requirement IDs (such as `DEAL-4`) and concern numbers refer to `docs/spec.md`. The look follows mockup 2, `docs/mockups/2-midnight-frame.html` and its screenshots.

Each phase ends with `npm test` passing and `docs/STATUS.md` updated, and is a commit point ("Build: phase 1" and so on). A fresh session can build one phase at a time: "Read docs/plan.md and build phase 3." Where the spec leaves something open, this plan makes a choice and says so under Risks.

## Files that change

Everything below is new, apart from `docs/STATUS.md`. `README.md`, `docs/intent.md`, `docs/spec.md` and the mockups stay as they are. If the build shows the spec is wrong or unclear somewhere, the session stops and asks before changing it.

### Root

| File | What it's for |
|---|---|
| `package.json` | the npm workspaces `frontend` and `e2e`, the scripts `dev`, `test` and `seed`, and `engines` asking for Node.js 24 or later |
| `package-lock.json` | made by npm |
| `pyproject.toml` | the backend's Python project: Python 3.12, FastAPI, Uvicorn, SQLAlchemy and Pydantic, with pytest and HTTPX as development dependencies, and the pytest settings |
| `.python-version` | `3.12`, so uv fetches that version on the first run |
| `uv.lock` | made by uv |
| `scripts/dev.mjs` | `npm run dev`, as in spec 2.6, using only what comes with Node.js |
| `scripts/checks.mjs` | the Node.js and uv checks, the plain-English messages, when to install, and the commands that differ on Windows, kept apart from `dev.mjs` so they can be tested |
| `scripts/checks.test.mjs` | Vitest tests for `checks.mjs` |

`dev.mjs` reads four settings from the environment, so the end-to-end tests start the app the same way the salesperson does: `ACCOUNTABLE_DATABASE` (from the spec), `ACCOUNTABLE_BACKEND_PORT` (8000 by default), `ACCOUNTABLE_FRONTEND_PORT` (5173) and `ACCOUNTABLE_OPEN_BROWSER` (on by default).

### Backend

| File | What it's for |
|---|---|
| `backend/__init__.py`, `backend/app/__init__.py` | make `backend.app` importable from the repo root |
| `backend/app/main.py` | the FastAPI app under `/api`, its routers, `GET /api/health`, startup (create the tables, and seed a new database), and the handler that turns every validation error into `{ "errors": { field: message } }` |
| `backend/app/db.py` | the engine (`ACCOUNTABLE_DATABASE`, or `data/accountable.db`, making `data/` if needed), foreign keys on for every connection, and the four tables with their checks and indexes from spec 2.3 |
| `backend/app/clock.py` | `today()` and `now()` in the computer's time zone, which tests can fix |
| `backend/app/rules.py` | stages and their probabilities, open stages, furthest stage, late, overdue and due soon, and the position between two cards |
| `backend/app/listing.py` | the search, sort and paging every table shares (TAB-1 to TAB-3), sorting only by each table's own list of columns |
| `backend/app/schemas.py` | Pydantic models for each request and reply |
| `backend/app/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py`, `dashboard.py` | the endpoints in spec 2.4 |
| `backend/app/seed.py` | the sample data (SEED-1 to SEED-4), the large data set with `--large` (SEED-5), and `python -m backend.app.seed` |
| `backend/tests/conftest.py` | a fresh database file for each test, a test client, a fixed today, and small helpers that make records |
| `backend/tests/test_*.py` | listed under Proof |

### Frontend

| File | What it's for |
|---|---|
| `frontend/package.json` | React, React Router, TanStack Query, TanStack Table, Recharts, `@dnd-kit/core` and `@dnd-kit/sortable`, React Aria Components, React Hook Form, Zod, date-fns and the three Fontsource fonts; Vite, TypeScript, Vitest, Testing Library and jsdom for development |
| `frontend/index.html`, `vite.config.ts`, `tsconfig.json` | Vite on its port with `strictPort`, `/api` passed on to the backend's port, and the Vitest settings, which also pick up `scripts/*.test.mjs` |
| `frontend/src/main.tsx`, `App.tsx` | the providers (TanStack Query, React Aria's `en-US` locale, the router) and the routes in spec 2.5 |
| `frontend/src/styles/tokens.css`, `global.css` | the colour tokens and tints from spec 2.7, the fonts, the focus ring and the base styles |
| `frontend/src/lib/format.ts` | money (GEN-11), dates and times (GEN-10), and dollars typed into a form turned into cents |
| `frontend/src/lib/stages.ts` | stage names, colours, usual probabilities and order |
| `frontend/src/lib/board.ts` | the pipeline's instant totals and the neighbours of a dropped card (PIPE-3, PIPE-5), as plain functions |
| `frontend/src/lib/useTableParams.ts` | search, sort, page and status kept in the address (TAB-5) |
| `frontend/src/api/client.ts` | the `fetch` wrapper, which turns a `422` reply into field errors (GEN-14) |
| `frontend/src/api/organizations.ts`, `contacts.ts`, `deals.ts`, `activities.ts`, `pipeline.ts`, `dashboard.ts` | the query and change hooks for each resource, each saying which data a change refreshes |
| `frontend/src/components/` | `Layout` (the Midnight sidebar), `DataTable`, `SearchBox`, `Pager`, `RecordDialog`, `ConfirmDelete`, `OrganizationForm`, `ContactForm`, `DealForm`, `ActivityForm`, `Timeline`, `OrganizationPicker`, `ContactPicker`, `StageBadge`, `StatusBadge`, `LatePill`, `Money`, `DateText`, `Toast` |
| `frontend/src/components/dashboard/` | `HeroPanel` (the headline figures and the revenue line), `PipelineBar`, `WonChart`, `Funnel`, `FollowUps`, `RecentActivity` |
| `frontend/src/components/pipeline/` | `Board`, `Column`, `DealCard`, and `announcements.ts` (what a screen reader hears during a move) |
| `frontend/src/pages/` | `Dashboard`, `Organizations`, `Organization`, `Contacts`, `Contact`, `Deals`, `Deal`, `Pipeline`, `NotFound` |
| `frontend/tests/` | listed under Proof |

### End-to-end tests

| File | What it's for |
|---|---|
| `e2e/package.json` | `@playwright/test` and `@axe-core/playwright` |
| `e2e/playwright.config.ts` | the installed Google Chrome (`channel: 'chrome'`), one worker, and a web server that runs `node scripts/dev.mjs` on ports 5180 and 8010, with a database in a temporary folder and no browser opened |
| `e2e/support/data.ts` | resets the test database to the sample data with `npm run seed`, and reads figures from the API to compare with the screen |
| `e2e/support/drag.ts` | mouse drags in small steps, which dnd-kit needs |
| `e2e/support/checks.ts` | runs axe-core on a screen, and fails a test on any browser console error |
| `e2e/tests/*.spec.ts` | listed under Proof |

### Docs

| File | What changes |
|---|---|
| `docs/STATUS.md` | how to install Node.js and uv on Mac, Linux and Windows; how to start, reset and test; and what's done, after each phase |
| `docs/plan.md` | this file |

## Order of work

The backend comes first, so every screen is built against real data and rules. The pipeline comes before the dashboard because it's the hardest part of the interface. Each phase adds its own tests, and every end-to-end test of a screen runs axe-core on it from the start.

### Phase 1: The skeleton and the commands

- Root `package.json` with the workspaces and the three scripts. `npm test` runs Vitest, pytest and Playwright in turn and stops at the first that fails.
- `pyproject.toml`, `.python-version` and `uv.lock`.
- `scripts/dev.mjs` and `scripts/checks.mjs` (GEN-1, GEN-2, GEN-3, spec 2.6):
  - Check Node.js 24 or later and uv, with a plain message and the install link for whatever is missing.
  - Run `npm install` only when `node_modules` is missing or older than `package-lock.json`. Run `uv sync --frozen`, which installs exactly what `uv.lock` says and fetches Python 3.12 if needed.
  - Check that both ports are free, and say so plainly if one isn't.
  - Start the backend with uv and wait for `/api/health`. Then start Vite, wait for it, open the browser and print the address.
  - Label each line of output with the server it came from. Stop both servers on Ctrl+C, and when the tests stop it.
  - On Windows: run `npm` through the shell, stop servers with `taskkill /T`, and open the browser with `start`.
- Backend: `main.py` with `/api/health`, `db.py` with all four tables and their indexes, and `clock.py`. The database file is made on the first start, empty until phase 3.
- Frontend: the Vite app, `tokens.css` and `global.css`, the bundled fonts, `Layout` with the Midnight sidebar as in mockup 2, and the eight routes, each showing only its page title for now.
- Install every frontend library now, so any clash between them shows up on day one.
- The three test runners, the Playwright config and `e2e/support/checks.ts`.
- `docs/STATUS.md`: the install steps and the three commands.

**Done when** `npm run dev` on a fresh copy of the repo installs everything, starts both servers, opens the browser on the dashboard and stops both on Ctrl+C. `npm test` passes `checks.test.mjs`, `test_db.py` and `shell.spec.ts`.

### Phase 2: Records, rules and deleting (backend)

- `rules.py`, `listing.py` and `schemas.py`.
- Organizations, contacts, deals and activities: add, read, change, delete, and the tables with search, sort and paging (TAB-1 to TAB-3, ORGS-1, CONS-1, CONS-2, DEALS-1).
- Every rule in spec 1.2: ORG-1, CON-1, DEAL-1 to DEAL-11, ACT-1 to ACT-6, and concerns 3, 9 and 10. A deal's reply says whether it's late, and whether its main contact no longer works at its organization (concern 3).
- Deleting (DEL-1 to DEL-5). A record's reply includes the counts the delete question needs.
- Timelines for deals and contacts (ACT-4, concern 4), newest first, 50 at a time. `before` is the time and id of the oldest entry shown, so entries with the same time are neither skipped nor repeated.
- Each deal change with its side effects, and each delete with its unlinking, happens in one transaction.
- Every time is set in Python from `clock.py`, never by SQLite, whose own clock is UTC.

**Done when** pytest passes for every rule above. The screens don't change in this phase.

### Phase 3: Sample data, pipeline and dashboard (backend)

- `seed.py` (SEED-1 to SEED-5):
  - The same data every time, from a fixed random seed, dated relative to today.
  - It follows the app's own rules: each deal's stage changes match its stage and furthest stage, won deals' main contacts are customers, and every main contact works at their deal's organization.
  - Whatever today's date, some deals are won between the first of this month and today, so the dashboard never opens on an empty month.
- A new database gets the sample data (GEN-5). `npm run seed` empties the tables and loads it again (GEN-6), working even while the app is running.
- `GET /pipeline` and `POST /deals/{id}/move`, with positions and renumbering as in spec 2.3. A new deal goes to the top of its column (PIPE-6).
- `GET /dashboard` (DASH-1 to DASH-7), as a handful of grouped queries. Months are worked out as date ranges, not with SQLite's own date functions, so they keep working when the database moves to Supabase.

**Done when** pytest passes for the seed, moves, the pipeline and the dashboard, and the timing guard with the large data set passes. The phase 1 shell test now also checks that sample data shows on the dashboard's API.

### Phase 4: Tables and forms

- `client.ts` and the query hooks, `format.ts`, `stages.ts` and `useTableParams.ts`.
- `DataTable` (TanStack Table, with sorting and paging done by the server), `SearchBox` (a 300 ms pause), and `Pager`, which keeps the last page on screen while the next loads.
- `RecordDialog` and the forms, built with React Hook Form, Zod and React Aria fields:
  - The organization picker and the contact picker search as you type. The contact picker offers only the chosen organization's contacts (DEAL-2), and changing the organization clears a main contact who doesn't work there (concern 3).
  - The deal form fills in the probability when a stage is chosen, and the close date with 30 days from today.
  - A `422` reply shows each message next to its field and keeps what was typed (GEN-14).
- `ConfirmDelete`, with the DEL-1 question built from the record's counts.
- The Organizations, Contacts (with the status filter) and Deals pages (with "Late"), styled as in spec 2.7 and 2.8.

**Done when** the Vitest tests for formatting, forms, table settings and the delete question pass, along with `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` and `persistence.spec.ts`.

### Phase 5: Record pages and timelines

- The Organization, Contact and Deal pages (ORG-2, ORGS-2, CON-3, CONS-3, DEALS-2), with linked records as links and tables, and the add buttons that start a contact or deal already linked to the organization.
- "No organization" and asking for one on save (DEAL-10). The concern 3 warning. "Late" on the deal page (DEAL-8).
- `Timeline` and `ActivityForm`: log, edit and delete activities, mark follow-ups done and not done, and "Show more" (ACT-2, ACT-4, ACT-6). Stage changes have no menu (ACT-3), and contact timelines label deal entries "On deal: …".

**Done when** the Vitest tests for `Timeline` pass, along with `records.spec.ts` and `timeline.spec.ts`.

### Phase 6: Pipeline board

- Get keyboard moves working first (PIPE-4), with the spoken messages, before the look. This is the riskiest piece.
- `Board`, `Column` and `DealCard`, with dnd-kit: drag to any place in any column, mouse and keyboard (PIPE-1 to PIPE-3).
- Instant totals for the board and each column (PIPE-5). A failed move puts the card back and says so (PIPE-7). After every move, the board, the deals table and the dashboard are refreshed from the server.
- The add button on each column (PIPE-6). The message when a contact becomes a customer (PIPE-8).
- The look from mockup 2: the Midnight band, white column panels that each scroll on their own, and cards with a probability meter, initials and "Late". While a card is dragged, it lifts and tilts, its old place fades, and a Sea Green tint shows where it will land.

**Done when** the Vitest tests for `board.ts` and `announcements.ts` pass, along with `pipeline.spec.ts` and `pipeline-keyboard.spec.ts`.

### Phase 7: Dashboard

- The layout from mockup 2 (spec 2.8), using Recharts with keyboard access on:
  - the hero panel: this month's revenue at 56px, the three other figures, and the revenue line
  - the pipeline bar split by stage
  - the deals-won bars, with this month in Sea Green
  - the funnel with its conversion figures
  - follow-ups, grouped into Overdue, Today and Next 7 days, each with a Done button
  - recent activity, grouped by day
- DASH-1 to DASH-8. Each figure links to the screen it comes from.

**Done when** the Vitest tests for the dashboard's data pass, along with `dashboard.spec.ts`.

### Phase 8: Accessibility, offline, speed and finishing

- Run axe-core over every screen and every dialog. Add a run-through done with the keyboard alone.
- A test with the network blocked, which also checks that the brand fonts load.
- The performance test with the large data set (GEN-7, concerns 6 and 7). If the board misses one second, long columns render only the cards on screen.
- Screenshots of the dashboard and pipeline at 1440 by 900, to compare by eye with mockup 2's.
- `docs/STATUS.md`: the final steps to install, start, reset and test.

**Done when** `npm test` passes in full, the screenshots match the mockup by eye, and `docs/STATUS.md` explains how to run the app. The Test stage follows, by hand.

## Risks

1. **Windows and Linux can't be tried on this Mac.** The parts of `dev.mjs` that differ by system (running `npm` through the shell, which Node.js requires on Windows, stopping servers with `taskkill`, opening the browser) live in `checks.mjs` and have unit tests. If the student has a Windows machine, it's worth one try there. Day 4's CI runs on Linux.
2. **Working offline after the first run.** `npm install` and `uv sync` go to the internet if they think something is out of date. `dev.mjs` runs `npm install` only when it's needed and runs `uv sync --frozen`, which works from uv's cache. The offline test covers fonts and requests, and the Test stage starts the app once with the internet off.
3. **A port already in use (a choice).** If `npm run dev` is started twice, Vite would quietly move to another port, and the second backend would fail with a confusing error. `dev.mjs` checks both ports first and says "Port 8000 is in use. Accountable may already be running." Vite runs with `strictPort`.
4. **Keyboard moves between columns.** dnd-kit's sortable lists are easy within one column. Moving between columns with the arrow keys, in columns that scroll, and saying "Proposal, position 3 of 12" takes extra code. That's why phase 6 starts with the keyboard and its test.
5. **About 500 cards on the board (concern 7).** Cards stay light: no request per card, and a card redraws only when it changes. If the board misses one second and long columns only render the cards on screen, dnd-kit can't drop beside a card that isn't drawn. So a keyboard move scrolls its target into view first.
6. **Mouse drags in Playwright.** dnd-kit waits until the pointer has moved a few pixels before a drag starts, so a plain `dragTo` can fail now and then. `e2e/support/drag.ts` moves the mouse in steps and waits for the drop slot before letting go.
7. **The board's instant totals and the server disagreeing.** Totals change before the server replies (PIPE-5), so two quick moves or a failed move could leave them wrong. The change hook saves the board before the move, cancels refreshes in flight, puts the board back on an error, and takes the server's figures once it replies.
8. **Positions running out of room.** Halving the gap between two cards loses precision after about 50 drops into the same gap. The server renumbers the column when a gap gets too small, and a test drops 100 cards into one gap.
9. **Dates, time zones and month ends.** Three things:
   - In JavaScript, `new Date("2026-11-24")` is midnight UTC, which shows as Nov 23 in the US. `format.ts` reads dates as calendar dates, and its tests run in a time zone west of UTC.
   - Times go over the API without an offset and mean the computer's local time.
   - On the first of a month, this month has almost nothing in it. The seed makes sure the current month always has won deals.

   Backend tests fix today at month ends, the year end and Feb 29. End-to-end tests compare the screen with the API rather than with fixed numbers, so they pass on any date.
10. **Search that contains the typed text can't use an index.** Each search reads the whole table. At 5,000 contacts that's a few milliseconds in SQLite, and the phase 3 timing guard would show otherwise. Search ignores case through `lower()`, and `%` and `_` in a search count as plain text.
11. **SQLite now, Postgres later.** The stack moves to Supabase later. The queries stick to SQLAlchemy Core expressions both databases understand: date ranges rather than SQLite's date functions, and `lower()` for comparisons that ignore case. Unique names ignoring case use an index on `lower(name)`, which both support.
12. **Moving a deal that has no organization, or whose main contact has moved (a choice).** DEAL-10 and concern 3 say saving a change asks for a valid organization and main contact. A drag on the board isn't a form, so there's nowhere to ask. This plan lets the move happen, and asks the next time the deal's form is saved. Question this if you'd rather the board refused the move.
13. **Date fields while typing (a choice).** React Aria's date fields show `11/24/2026` while a date is typed, which is the usual US form for typing. Everywhere else dates show as `Nov 24, 2026` (GEN-10).
14. **Charts drawn by a library.** Recharts draws a little differently from the hand-drawn SVG in the mockup. It covers each piece (colouring one bar for the current month, a flat area, a funnel), but small differences in spacing are likely. Phase 8 compares screenshots by eye. The aim is the same layout, colours and type, not a pixel-for-pixel copy.
15. **Accessibility checks finding problems in libraries.** axe-core may flag markup from Recharts or React Aria. Problems get fixed where they start. If a rule has to be skipped for one element, the test says why in a comment. The contrast check is never skipped.
16. **Tests and your data.** The tests use their own database in a temporary folder and their own ports (5180 and 8010, plus 5181 and 8011 for the restart test). They never touch `data/accountable.db`, and they can run while `npm run dev` is running. Resetting the sample data before tests that change it adds a second or two each, so `npm test` takes a few minutes with one worker. Ed's optional step to run tests in parallel comes at the Test stage.
17. **The size of the build.** Eight phases is a lot for one session, and usage limits apply. Each phase stands alone, ends with passing tests and is a commit point, so a limit or a fresh session loses nothing.

## Proof

Spec section 2.11 maps each success criterion in the intent to these tests. Every test below runs in `npm test`.

### Backend unit tests (pytest, `backend/tests/`)

- **`test_db.py`**:
  - The tables are created on start, and foreign keys are on.
  - A new database gets the sample data (GEN-5). An existing one is left as it is.
- **`test_rules.py`**:
  - Usual probabilities, open stages, and the furthest stage.
  - Late: an open deal with a close date before today, not today itself, and never a won or lost deal.
  - Overdue, and due soon (today to 7 days ahead), at their edges.
  - Month arithmetic at month ends, the year end and Feb 29.
- **`test_listing.py`**:
  - Search finds rows containing the text, ignoring case, with `%` and `_` treated as plain text (TAB-1).
  - Sort works both ways on each allowed column, and an unknown column is refused (TAB-2).
  - Pages hold 25 rows, with the right total and the right last page (TAB-3).
- **`test_organizations.py`**:
  - A name is required and unique ignoring case, and `https://` is added to websites (ORG-1).
  - The table's contact and open-deal counts and open pipeline value (ORGS-1).
  - The page's open-deal totals and won revenue (ORG-2).
  - The delete counts.
- **`test_contacts.py`**:
  - A name is required, an email must look like one, and a new contact starts as a lead (CON-1).
  - The status filter and the organization filter (CONS-2).
  - Search includes the organization's name (CONS-1).
  - The deals they're the main contact for (CON-3).
- **`test_deals.py`**:
  - Required fields and their messages (DEAL-1).
  - The main contact must work at the organization (DEAL-2).
  - A new stage sets its usual probability. A probability set by hand stays until the stage changes, and wins when it's set in the same save (DEAL-3, DEAL-4).
  - Won is always 100% and Lost always 0% (concern 10).
  - The close date becomes today on Won or Lost and can be edited after (DEAL-5). A reopened deal keeps it (concern 9).
  - Winning makes the main contact a customer, the reply says so, and losing or reopening never changes them back (DEAL-6).
  - One stage-change entry for each change of stage, and none for other edits (DEAL-7).
  - `is_late` (DEAL-8) and expected revenue (DEAL-9).
  - A deal with no organization can't be saved until it has one (DEAL-10).
  - The furthest stage only goes up, and Lost never counts (DEAL-11).
  - The flag for a main contact who has moved, and saving asks for a valid one (concern 3).
- **`test_activities.py`**:
  - Exactly one of contact and deal, a description is required, and the time defaults to now (ACT-1).
  - Activities can be logged, edited and deleted. Stage changes can't be edited or deleted by hand (ACT-2, ACT-3).
  - A deal's timeline, and a contact's timeline with their main-contact deals' entries labelled. The entries follow a change of main contact (ACT-4, concern 4).
  - Newest first, 50 at a time, with no gaps or repeats when times are equal.
  - Overdue and due soon, and marking done and not done (ACT-5, ACT-6).
- **`test_deleting.py`**:
  - The delete counts (DEL-1).
  - Deleting an organization keeps its contacts and deals, unlinked (DEL-2).
  - Deleting a contact removes their own activities and keeps their deals with no main contact. Those deals' activities stay (DEL-3).
  - Deleting a deal removes its activities and stage changes (DEL-4).
  - Every other table's row count is unchanged (DEL-5).
  - A delete that fails halfway leaves nothing changed.
- **`test_moves.py`**:
  - A card goes halfway between its neighbours, and to the top or bottom of a column.
  - Only the moved card changes, and a column is renumbered after 100 drops into the same gap.
  - A move to another column applies DEAL-4 to DEAL-7. A move within a column adds no entry.
  - A new deal goes to the top of its column (PIPE-6).
  - Unknown neighbours are refused.
- **`test_pipeline.py`**:
  - Every open deal, in position order.
  - Won and Lost show only deals closed in the last 30 days, tested on day 30 and day 31 (PIPE-1).
  - Organization and contact names are included.
- **`test_dashboard.py`**, with a small known data set and a fixed today:
  - Headline figures with last month's beside them (DASH-1).
  - 12 months of revenue and deals won, including this one, with empty months as zero, across a year end (DASH-2, DASH-3).
  - Value and expected revenue for each open stage (DASH-4).
  - The funnel, as concern 5 describes: skipped stages, lost deals counted up to the furthest open stage, only deals created in the last 12 months, and the share from each stage before (DASH-5).
  - Follow-ups: overdue first, then by date, within the 7-day window, with done ones left out (DASH-6).
  - The 10 newest entries of any kind (DASH-7).
  - Winning a deal or logging a follow-up changes the reply (DASH-8).
- **`test_seed.py`**:
  - Counts close to SEED-1, every stage and status present, and about 10 leads with no organization.
  - Deal values from $5,000 to $150,000, deals closed in the last 30 days, and a few late (SEED-2).
  - About 8 follow-ups due within 7 days, about 5 overdue, and some done (SEED-3).
  - The data follows the app's rules.
  - Seeding twice gives the same data (SEED-4).
  - Won deals this month even when today is the first.
  - Seeding empties the tables first (GEN-6).
  - The large set's counts (SEED-5).
- **`test_performance.py`**: with the large data set, each table, timeline, the pipeline and the dashboard reply in under 300 ms. This is a guard that catches a slow query early. GEN-7 itself is proven end to end.

### Frontend and script unit tests (Vitest)

- **`scripts/checks.test.mjs`**:
  - The messages when Node.js is too old and when uv is missing (GEN-2).
  - When `npm install` is needed.
  - The Windows commands.
- **`frontend/tests/format.test.ts`**:
  - Dates, times, and the two together (GEN-10).
  - Money with and without cents, and the short axis forms (GEN-11).
  - Typed dollars turned into cents exactly.
  - Dates that don't move a day in a time zone west of UTC.
- **`stages.test.ts`**: the order, names, colours and usual probabilities, matching DEAL-3.
- **`board.test.ts`**:
  - Board and column totals after a move between columns and within one (PIPE-5).
  - Won and Lost left out of the open totals.
  - The new stage's usual probability used for expected revenue.
  - The neighbours sent for a drop at the top, middle and bottom.
- **`announcements.test.ts`**: what a screen reader hears on pick up, each move, drop and cancel (PIPE-4).
- **`useTableParams.test.ts`**: search, sort, page and status read from and written to the address. A new search goes back to page 1 (TAB-5).
- **`forms.test.tsx`**:
  - The deal form needs an organization, fills in the probability from the stage, fills in the close date, and clears a main contact who doesn't work at a newly chosen organization.
  - The contact form's email check.
  - Server messages shown next to their fields, with what was typed kept (GEN-14).
- **`ConfirmDelete.test.tsx`**: the DEL-1 question for each kind of record, with "1 contact" and "3 deals" worded correctly.
- **`DataTable.test.tsx`**:
  - Headings are buttons that say how they're sorted.
  - The empty message (TAB-6).
  - Enter on a row opens it (TAB-4).
- **`Timeline.test.tsx`**:
  - "On deal: …" on a contact's timeline.
  - No menu on stage changes.
  - "Overdue", and the done checkbox.
- **`dashboard.test.ts`**:
  - The dashboard reply turned into chart data.
  - The current month highlighted.
  - Follow-ups grouped into Overdue, Today and Next 7 days.

### End-to-end tests (Playwright, `e2e/tests/`)

Every test fails on a browser console error and runs axe-core on each screen it opens.

- **`shell.spec.ts`**:
  - The app opens on the dashboard.
  - The sidebar reaches all five sections, each with one `h1` and the current section marked.
  - From phase 3, sample data shows on every screen (criterion 1).
- **`organizations.spec.ts`**:
  - Add, search, sort, page, edit and delete, with the delete question.
  - A duplicate name shows its message next to the field.
- **`contacts.spec.ts`**:
  - Add a lead with no organization.
  - Filter by status, which stays after a refresh.
  - Edit.
  - Delete: their activities go, and their deals stay with no main contact.
- **`deals.spec.ts`**:
  - Adding a deal asks for an organization.
  - The contact picker offers only that organization's contacts.
  - "Late" in the table.
  - Set the probability by hand.
  - Edit and delete.
- **`persistence.spec.ts`**:
  - A change survives a refresh.
  - A second start of the app on the same database shows the change and doesn't reseed.
  - `npm run seed` brings back the sample data.
  - Back returns to the same table view (GEN-4, GEN-6, TAB-5).
- **`records.spec.ts`**:
  - Each record's page shows its linked records, and the links work.
  - Add a contact and a deal from an organization's page.
  - A deal with no organization shows "No organization" and asks for one on save.
  - The warning for a main contact who has moved.
- **`timeline.spec.ts`**:
  - Log a note, a call and an email with follow-ups, on a contact and on a deal. Each appears newest first.
  - A deal's entries appear on its main contact's timeline, labelled.
  - Edit and delete an activity.
  - Mark a follow-up done and not done.
  - Stage changes appear, with no menu.
  - "Show more".
- **`pipeline.spec.ts`**:
  - A mouse drag to another column changes the stage and probability, and the Deals table shows both.
  - A card dropped higher or lower in its own column is still there after a refresh.
  - Totals change before the server replies, tested by holding back the reply.
  - A failed move puts the card back and says so.
  - A drop in Won sets today's close date, makes the contact a customer and shows the message.
  - A deal added in a column starts there, at the top.
  - Late cards show "Late".
  - Won and Lost hold only the last 30 days.
- **`pipeline-keyboard.spec.ts`**:
  - Tab to a card, Space to pick it up, the arrow keys within and between columns, and Space to drop. Escape cancels.
  - What a screen reader hears at each step.
  - The result after a refresh.
- **`dashboard.spec.ts`**:
  - The figures match `/api/dashboard`.
  - The line chart, bar chart, pipeline bar and funnel are there and can be read from the keyboard.
  - A follow-up marked done leaves the list.
  - A deal won on the board raises revenue and deals won.
  - A follow-up logged for tomorrow appears.
  - Each figure's link goes to its screen.
- **`accessibility.spec.ts`**:
  - axe-core on every screen and every open dialog.
  - A run-through with the keyboard alone: add an organization, a contact and a deal, log an activity, move a card, mark a follow-up done, and delete a record.
  - Focus rings show, and dialogs keep focus and return it when they close (GEN-9).
- **`offline.spec.ts`**: with every request outside `localhost` blocked, every screen loads, the brand fonts are in use, and nothing fails (GEN-12).
- **`performance.spec.ts`**:
  - Loads the large data set and opens each screen once to warm up.
  - Then every screen, opened from the sidebar and by a refresh, shows its content in under a second. That includes the board with about 500 cards, a table search and a record's timeline (GEN-7).
  - Puts the sample data back at the end.
- **`screenshots.spec.ts`**: saves the dashboard and pipeline at 1440 by 900 into `test-results/`, to compare with mockup 2. It doesn't compare pixels.

### Checked by hand

- **Criterion 7:**
  - The screenshots against `docs/mockups/2-midnight-frame-dashboard.png` and `2-midnight-frame-pipeline.png`.
  - Every other screen, by eye, against spec 2.7.
- **Criterion 8:** Firefox, Safari and Edge at 1280 pixels wide. The automated tests use Chrome only.
- **GEN-3:** one start with the internet off.
- **Criterion 10:** at the Test stage, the student uses every section and every action as a salesperson would, with the browser's console open and no errors.
