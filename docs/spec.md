# Spec: Accountable

This file describes Accountable as it is today: the problem it solves, what it does and how it's built. It follows the stack in `docs/TECH_STACK.md` and the brand in `docs/BRAND.md`. A change that alters the product updates this file on its branch, so it always describes the whole product.

The look is mockup 2, Midnight frame: `docs/mockups/2-midnight-frame.html` and its two screenshots. The dashboard and the pipeline follow it, and every other screen follows its style, within the rules below.

Requirements have IDs, such as `DEAL-4`. Questions that the requirements left open, and how each was settled, are numbered concerns at the end of this file, such as concern 3. The code, the tests and each change's plan refer to both, so IDs and numbers never change, and new ones go at the end of their list.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance (1.4).
- **Organizations**: the companies we do business with (1.5).
- **Contacts**: the people we deal with, including leads and customers (1.6).
- **Deals**: the potential sales, with each one's stage, value and close date (1.7).
- **Pipeline**: the deals as cards on a board, one column per stage (1.8).

It keeps four kinds of record: organizations, contacts, deals and activities (1.2). It comes with sample data, so every screen looks alive the first time it starts (1.9).

**Who uses it:** one salesperson at a small B2B software company that sells subscriptions and services to other businesses. They use Accountable on their own computer every day. They aren't technical: they can follow written steps to install Node.js and uv once, and after that only need one command. The rest of the sales team joins later. No other systems are involved yet.

## 1. Requirements

### 1.1 General

- **GEN-1** `npm run dev` starts the backend and the frontend together on Mac, Linux and Windows, then opens the app in the default browser at `http://localhost:5173`. It prints that address too. If port 8000 or 5173 is already in use, it stops before starting anything and says so plainly, adding that Accountable may already be running in another terminal.
- **GEN-2** Node.js 24 or later and uv are the only things installed by hand, following the steps in `docs/STATUS.md`. If either is missing, `npm run dev` says which one in plain English and how to install it.
- **GEN-3** On its first run `npm run dev` installs the npm and Python packages and Python 3.12. After that the app starts and works with no internet connection.
- **GEN-4** Every change is saved to a local database file straight away. It's still there after a browser refresh and after the app is stopped and started again.
- **GEN-5** When the database file doesn't exist, the backend creates it and fills it with the sample data.
- **GEN-6** `npm run seed` deletes all the data and loads the sample data again. It works while the app is running.
- **GEN-7** With about 5,000 contacts, 2,000 deals and 20,000 activities, every screen opens in under a second (see concern 6).
- **GEN-8** The app works in the latest Chrome, Edge, Firefox and Safari, on screens 1280 pixels wide or more, in light mode.
- **GEN-9** Everything can be done with the keyboard alone, including moving pipeline cards. All text meets WCAG AA contrast.
- **GEN-10** Dates show as `Nov 24, 2026`, times as `3:30 PM`, and both together as `Nov 24, 2026, 3:30 PM`. Date fields in forms are typed as `11/24/2026`, the usual US form for typing a date.
- **GEN-11** Money always shows its currency: `$12,500`, with cents only when there are any (`$12,500.50`). Chart axes may shorten it (`$12.5K`, `$1.2M`), and the pipeline board's totals are in whole dollars. Values are US dollars.
- **GEN-12** The brand fonts are bundled with the app, so it looks the same offline.
- **GEN-13** Labels and messages are short, in plain business English, with no exclamation marks.
- **GEN-14** When something can't be saved, the app says why, next to the field when the problem is with a field, and keeps what was typed.

### 1.2 Records and their rules

**Organization**

- **ORG-1** Fields: name (required, unique ignoring case), website, industry and notes (all optional). A second organization with the same name is refused: "An organization called … already exists." A website must look like a web address, a host with a dot in it such as `example.com`, or `localhost`, and one without `http://` or `https://` gets `https://` added.
- **ORG-2** An organization's page lists its contacts and its deals, with its open pipeline, expected revenue, won revenue and number of contacts.

**Contact**

- **CON-1** Fields: name (required), email (optional, must look like an email address), phone, job title, organization (all optional) and status (lead, qualified or customer). A new contact starts as a lead, and a save that clears the status sets it back to lead.
- **CON-2** A lead is a contact with the lead status. There's no separate list of leads.
- **CON-3** A contact's page shows their organization, the deals they're the main contact for and their timeline.

**Deal**

- **DEAL-1** Fields: name (required), organization (required), main contact (optional), stage (required), value (required, from $0 to $1,000,000,000,000), probability of close (0 to 100%; a new deal takes its stage's usual probability unless one is given, and a save can't clear it), close date (required).
- **DEAL-2** The main contact must work at the deal's organization. The picker only offers that organization's contacts. A contact with no organization can't be a deal's main contact. (Concern 3 covers a contact who moves.)
- **DEAL-3** Stages, in order, with their usual probability: New 5%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%. New, Qualified, Proposal and Negotiation are the open stages.
- **DEAL-4** When a deal's stage changes, its probability becomes the new stage's usual probability, unless the same save sends a probability, which then counts as set by hand. A probability set by hand on an open deal is kept until the stage changes. Won is always 100% and Lost is always 0%.
- **DEAL-5** When a deal moves to Won or Lost, its close date becomes today, unless the same save sets the close date. It can be edited afterwards.
- **DEAL-6** When a deal moves to Won, or is added at Won, and it has a main contact whose status isn't customer, their status becomes customer. Nothing changes their status back by itself, even if the deal is later lost or reopened.
- **DEAL-7** Every change of stage adds an entry to the deal's timeline, such as "Moved from Proposal to Negotiation". Adding a deal, or moving a card within its own column, doesn't.
- **DEAL-8** A deal is late when it's in an open stage and its close date is before today. Late deals stand out in the Deals table, on their pipeline card and on their page.
- **DEAL-9** Expected revenue is value times probability, for open deals only.
- **DEAL-10** A deal whose organization has been deleted shows "No organization". Saving a change to it asks for an organization.
- **DEAL-11** Each deal keeps the furthest stage it has reached, for the funnel (concern 5).

**Activity**

- **ACT-1** Fields: type (note, call or email), the contact or deal it's logged on (exactly one), description (required), when it happened (date and time, defaults to now), follow-up date (optional) and whether the follow-up is done. An activity stays on the record it was logged on: editing it can't move it to another.
- **ACT-2** Activities can be logged, edited and deleted from any contact's or deal's page.
- **ACT-3** Stage-change entries are made by the app. They can't be edited or deleted by hand, and they go when their deal is deleted.
- **ACT-4** A timeline shows newest first. A deal's timeline shows its activities and stage changes. A contact's timeline shows their own activities, plus the activities and stage changes of the deals they're the main contact for, each labelled with the deal's name (concern 4).
- **ACT-5** A follow-up is open until it's marked done. An open follow-up is overdue when its date is before today, and it's due soon when its date is today or within the next 7 days.
- **ACT-6** A follow-up can be marked done, and marked not done again, from its timeline. It can be marked done from the dashboard.

**Deleting**

- **DEL-1** Every delete asks first. The question says what will happen to the linked records, with counts, and that it can't be undone. For example: "Delete Northgate Logistics? Its 4 contacts will have no organization, and its 3 deals will show No organization. This can't be undone."
- **DEL-2** Deleting an organization keeps its contacts and deals. The contacts are left with no organization, and the deals show "No organization".
- **DEL-3** Deleting a contact deletes the activities logged on them. The deals they were the main contact for are kept, with no main contact.
- **DEL-4** Deleting a deal deletes its activities, including its stage changes.
- **DEL-5** Nothing else is ever deleted along with a record.

### 1.3 Tables

These apply to the Organizations, Contacts and Deals tables, and to the smaller tables on organization and contact pages.

- **TAB-1** A search box finds rows whose text fields contain what's typed, ignoring case. Results update as you type, after a short pause.
- **TAB-2** Clicking a column heading sorts by it. Clicking again reverses the order. The heading shows which way it's sorted.
- **TAB-3** Tables show 25 rows at a time, with the total (such as "26–50 of 5,000") and buttons for the previous and next page.
- **TAB-4** Each table has a button to add a record, and each row has Edit and Delete. Clicking a row opens the record's page. The name in each row is a link, so Tab and Enter open it too.
- **TAB-5** Search, sort and page are kept in the address, so a refresh or the Back button returns to the same view. On an organization's page, its contacts table and its deals table each keep their own.
- **TAB-6** An empty table says so in plain words, such as "No contacts match "smith"."

### 1.4 Dashboard

The landing page, at `/`.

- **DASH-1** Four headline figures: revenue won this month, deals won this month, open pipeline (total value of open deals, with how many) and expected revenue. Each of the first two shows last month's figure beside it.
- **DASH-2** A line chart of revenue won each month for the last 12 months, including this one, by close date.
- **DASH-3** A bar chart of deals won each month for the same 12 months.
- **DASH-4** A visual of the open pipeline: the value and expected revenue at each open stage, in stage colours.
- **DASH-5** A sales funnel of the value that reaches each stage (concern 5), with the count of deals and the share that went on from the stage before.
- **DASH-6** Follow-ups: every open follow-up that is overdue or due in the next 7 days, overdue first, then by date. Each shows its description, the contact or deal it's on (as a link) and its date, with "Overdue" or "Today" where that applies. Each can be marked done right there, and then leaves the list.
- **DASH-7** Recent activity: the 10 newest timeline entries of any kind, from any record, each linking to its contact or deal.
- **DASH-8** Every figure matches the data. A deal won elsewhere in the app, or a follow-up logged, shows on the dashboard the next time it's opened.

The dashboard has no button to log an activity. An activity belongs to a contact or a deal, so it's logged on their pages.

### 1.5 Organizations

- **ORGS-1** The Organizations table has the columns Name, Industry, Website, Contacts (count), Open deals (count) and Open pipeline (value). It searches name, industry and website, and is sorted by name at first.
- **ORGS-2** An organization's page shows its details and notes, its contacts and deals in tables, and buttons to edit it, delete it, and add a contact or deal already linked to it.

### 1.6 Contacts

- **CONS-1** The Contacts table has the columns Name, Status, Organization, Job title, Email and Phone. It searches name, email, phone, job title and organization name, and is sorted by name at first. Status sorts in the order lead, qualified, customer.
- **CONS-2** A status filter above the table: All, Lead, Qualified, Customer. It's kept in the address like search and sort.
- **CONS-3** A contact's page shows their details, a link to their organization (or "No organization"), the deals they're the main contact for, and their timeline with a form to log an activity.

### 1.7 Deals

- **DEALS-1** The Deals table has the columns Name, Organization, Main contact, Stage, Value, Probability and Close date. Late deals are marked "Late" next to the close date. It searches the deal name, organization name and main contact name. It's sorted by stage, then close date, at first, and stage sorts in stage order. The deals table on an organization's page starts the same way.
- **DEALS-2** A deal's page shows its stage, value, probability, expected revenue, close date (marked if late), organization and main contact as links, and its timeline with a form to log an activity.

### 1.8 Pipeline

- **PIPE-1** One column per stage, in stage order. The four open columns show all their deals. The Won and Lost columns show deals closed in the last 30 days. Older closed deals are still in the Deals table.
- **PIPE-2** Each card shows the deal's name, organization, value and close date, and "Late" when it's late. Clicking a card, or pressing Enter on it, opens the deal.
- **PIPE-3** A card can be dragged to any place in any column. It stays exactly where it was dropped, after a refresh too. Dropping in another column changes the stage, with everything in DEAL-4 to DEAL-7.
- **PIPE-4** Cards can be moved with the keyboard: Tab to a card, Space to pick it up, the arrow keys to move it within and between columns, Space or Enter to drop and Escape to cancel. A screen reader hears where the card is at each step.
- **PIPE-5** The board shows the total value and expected revenue of all open deals. Each column shows its count and total value, and each open column shows its expected revenue too. All of them change as soon as a card is dropped, before the server replies.
- **PIPE-6** Each column has a button to add a deal at that stage, and the page's own Add deal button adds one at New. A new deal goes to the top of its column, wherever it was added, and so does a deal whose stage is changed in its form.
- **PIPE-7** If a move can't be saved, the card goes back where it was and the app says so.
- **PIPE-8** When a deal is won, by dropping its card in Won or by saving its form, and its main contact becomes a customer, a short message says so: "Northgate renewal won. Dana Ortiz is now a customer."

### 1.9 Sample data

- **SEED-1** A B2B software company that sells subscriptions and services to other businesses. About 40 organizations across 8 industries, about 180 contacts at every status (3 to 5 at each organization, plus 10 leads with no organization), about 120 deals and about 700 activities. Every organization has at least one deal, and about one deal in ten has no main contact.
- **SEED-2** Deals from $5,000 to $150,000, in steps of $500, at every stage: won and lost deals spread over the past 12 months, some closed in the last 30 days, open deals expected to close in the months ahead, and a few late. Some deals are won between the first of this month and today, whatever today's date, so the dashboard never opens on an empty month. A few open deals have a probability set by hand.
- **SEED-3** Activities of every type over the past 12 months, with stage-change entries that match each deal's history, about 8 follow-ups due in the next 7 days, about 5 overdue, a few further ahead, and some done.
- **SEED-4** The data is the same every time it's seeded, from a fixed random seed, apart from being dated relative to today. It follows the app's own rules: stage changes match each deal's stage and furthest stage, won deals' main contacts are customers, and every main contact works at their deal's organization.
- **SEED-5** A large data set (600 organizations, about 5,000 contacts, 2,000 deals and 20,000 activities) can be loaded for the performance tests with `uv run python -m backend.app.seed --large`. It isn't part of the salesperson's commands.

### 1.10 Not in the product yet

Sign-in, user accounts, or several people sharing the same data; a record of who did what; using Accountable from anywhere but the computer it runs on; dark mode or a phone layout; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## 2. Design

### 2.1 How it fits together

```
Browser  --->  Vite dev server (localhost:5173)  --- /api/* --->  FastAPI (localhost:8000)  --->  SQLite file
               serves the React app                proxied         JSON API, all the rules        data/accountable.db
```

- The frontend never talks to the database. It calls the JSON API under `/api`, which Vite passes on to FastAPI.
- Every business rule lives in the backend: probabilities, close dates, customer status, stage-change entries, deleting and unlinking, late and overdue flags, and dashboard figures. The frontend shows what the API returns. It only repeats a rule to show a change before the server replies (the pipeline totals in PIPE-5), and the server's reply always wins.
- Dates that decide something (late, overdue, due soon, closed in the last 30 days) are worked out by the backend from one `today()` function, so every screen agrees. Backend tests can set the date. The frontend uses the browser's date only to fill in forms.

### 2.2 Repo layout

```
package.json            root scripts; frontend/ and e2e/ are npm workspaces
pyproject.toml, uv.lock the backend's Python project, with the settings for its checks
eslint.config.js        the lint rules for the frontend
gitleaks-files.toml     lets the scan of the files on disk pass over .env
.python-version         3.12, so uv fetches that version on the first run
lefthook.yml            what runs before each commit
.claude/
  settings.json         when Claude Code runs its two hooks
  hooks/                check-on-stop.mjs and block-env-edits.mjs
.github/
  workflows/ci.yml      what GitHub runs on every push
scripts/
  dev.mjs               npm run dev: checks, installs, starts both servers
  checks.mjs            the Node.js and uv checks, their messages, the port check,
                        the settings read from the environment, and the commands that
                        differ on Windows, kept apart from dev.mjs so they can be tested
  run.mjs, suites.mjs   npm test, npm run check, npm run check:quick and npm run
                        check:commit: the list of checks, run in turn and summed up
  *.test.mjs            Vitest tests for the scripts and the Claude Code hooks
backend/
  app/
    main.py             FastAPI app, routers, startup (create tables, seed if new),
                        and the handler that turns validation errors into field messages
    db.py               engine, SQLAlchemy Core tables, indexes, TRANSACTION
    clock.py            today() and now()
    listing.py          the search, sort and paging every table shares
    schemas.py          Pydantic request and response models
    rules.py            stages, probabilities, late and follow-up rules, positions
    routers/            organizations, contacts, deals, pipeline, activities, dashboard
    seed.py             sample data and the large data set
  tests/                pytest
frontend/
  index.html, vite.config.ts, tsconfig.json
                        the page, the dev server (its port, and /api passed on to the
                        backend) and the Vitest settings
  .prettierrc.yaml      the formatting
  public/               the favicon
  src/
    main.tsx, App.tsx   providers and routes
    api/                API client, one query hook file per resource, what each change refreshes
    components/         Layout, DataTable, TablePanel, SearchBox, Pager, RecordDialog,
                        ConfirmDelete, the record forms, ActivityForm, Timeline,
                        OrganizationPicker, ContactPicker, StageBadge, StatusBadge,
                        LatePill, Money, DateText, Toast and smaller pieces
    components/dashboard/  the dashboard's panels and charts
    components/pipeline/   the board, its columns and cards, where the arrow keys move a
                        card, and what a screen reader hears
    pages/              Dashboard, Organizations, Organization, Contacts, Contact, Deals,
                        Deal, Pipeline, NotFound
    lib/                format.ts (money and dates), stages.ts, board.ts (the board's
                        instant totals), dashboard.ts, useTableParams.ts, useDebounced.ts
    styles/             tokens.css, global.css
  tests/                Vitest
e2e/
  playwright.config.ts  Google Chrome, one worker, the app started on the test ports
  support/              resetting the data, mouse drags, keyboard moves, axe-core and
                        console checks, the test ports
  tests/                Playwright Test
data/                   the database file (database files are git-ignored)
docs/                   this spec, the stack, the brand, status, the review policy,
                        the mockups, and changes/<branch name>/ for each change
AGENTS.md               instructions for coding agents
README.md, course/, assets/, community_contributions/
                        the course's own material, not part of the app
```

### 2.3 Data model

SQLite, through SQLAlchemy Core, with foreign keys turned on for every connection (`PRAGMA foreign_keys = ON`). Tables are created at startup if they don't exist. Proper migrations come with Supabase, later. Every connection also turns on SQLite's write-ahead log and waits up to 10 seconds when the file is locked. Every time is set in Python from `clock.py`, never by SQLite, whose own clock is UTC.

**organizations**

| Column | Type | Notes |
|---|---|---|
| id | integer | primary key |
| name | text | required, unique ignoring case (an index on `lower(name)`) |
| website, industry, notes | text | optional |
| created_at, updated_at | datetime | |

**contacts**

| Column | Type | Notes |
|---|---|---|
| id | integer | primary key |
| name | text | required |
| email, phone, job_title | text | optional |
| organization_id | integer | optional, references organizations, set to null when it's deleted |
| status | text | `lead`, `qualified` or `customer` |
| created_at, updated_at | datetime | |

**deals**

| Column | Type | Notes |
|---|---|---|
| id | integer | primary key |
| name | text | required |
| organization_id | integer | references organizations, set to null when it's deleted. Required when saving through the API. |
| main_contact_id | integer | optional, references contacts, set to null when it's deleted |
| stage | text | `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` |
| furthest_stage | text | the furthest of New, Qualified, Proposal, Negotiation and Won it has reached |
| value_cents | integer | value in US cents, 0 or more (the API also caps it, DEAL-1) |
| probability | integer | 0 to 100 |
| close_date | date | required |
| position | real | order within its column, smallest at the top |
| created_at, updated_at | datetime | |

**activities**

| Column | Type | Notes |
|---|---|---|
| id | integer | primary key |
| kind | text | `note`, `call`, `email` or `stage_change` |
| contact_id | integer | references contacts, deleted with it |
| deal_id | integer | references deals, deleted with it |
| description | text | required for logged activities |
| from_stage, to_stage | text | stage changes only |
| occurred_at | datetime | local time |
| follow_up_date | date | optional |
| follow_up_done | boolean | false by default |
| created_at, updated_at | datetime | |

A check makes sure exactly one of `contact_id` and `deal_id` is set. Other checks keep status, stage, furthest stage and kind to their lists, values at 0 or more, and probabilities from 0 to 100.

**Indexes:** contacts by organization, status and `lower(name)`; deals by organization, main contact, stage and position, close date, and `lower(name)`; activities by contact and time, by deal and time, by time, and open follow-ups by date.

**Positions.** When a card is dropped, the client sends the ids of the cards just above and below it. The server sets the card's position halfway between theirs (or 1 above or below the end card). When the gap between two positions falls below 0.000000001, the server renumbers that column 1, 2, 3 and so on. Only the moved card changes, apart from those rare renumberings.

**Portable queries.** The database moves to Supabase's Postgres later, so queries stick to SQLAlchemy Core expressions both understand: months are date ranges rather than SQLite's date functions, and comparisons that ignore case use `lower()`.

### 2.4 API

All under `/api`, JSON in and out. Money goes over the API in cents. Dates are `YYYY-MM-DD`, and times are ISO 8601 with no offset, meaning the computer's local time. An offset sent with a time is dropped, not converted.

**Lists** take `search`, `sort`, `dir` (`asc` or `desc`), `page` (1 or more) and `page_size` (1 to 100, 25 by default), and return `{ items, total, page, page_size }`. Search matches text that contains what's typed, ignoring case, with `%` and `_` taken as plain characters. Each table can only be sorted by its own columns (1.5 to 1.7), and any other gives a 422 on `sort`. Empty values sort last in both directions, and rows that tie are in id order.

| Method and path | What it does |
|---|---|
| `GET /health` | `{ "status": "ok" }`, for the dev script and tests |
| `GET /organizations` | the table, with contact count, open deal count and open pipeline value |
| `POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | one organization. `GET` includes the counts the delete question needs. |
| `GET /organizations/{id}/contacts`, `GET /organizations/{id}/deals` | the tables on its page |
| `GET /contacts` | the table, also takes `status` and `organization_id` |
| `POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | one contact. `GET` includes their organization and the counts the delete question needs. |
| `GET /contacts/{id}/deals` | the deals they're the main contact for |
| `GET /contacts/{id}/timeline` | their timeline, newest first, as `{ items, next_before }`, 50 entries at a time. `before` takes `next_before` to get older ones. |
| `GET /deals` | the table, each row with its organization's and main contact's names, expected revenue and `is_late` |
| `POST /deals`, `GET/PATCH/DELETE /deals/{id}` | one deal, with `is_late` and `main_contact_mismatch`, which says its main contact no longer works at its organization (concern 3). `POST` and `PATCH` apply DEAL-4 to DEAL-7 and DEAL-11, and their reply's `became_customer` names the contact who became a customer, if any. |
| `GET /deals/{id}/timeline` | its timeline, as for contacts |
| `GET /pipeline` | every open deal, plus won and lost deals closed in the last 30 days, in column order, with names of organizations and contacts, today's date and the first day of the 30 days |
| `POST /deals/{id}/move` | `{ stage, after_id, before_id }`: change stage and place in one step, with DEAL-4 to DEAL-7 and DEAL-11 (see Moves below) |
| `POST /activities`, `PATCH/DELETE /activities/{id}` | log, edit (including marking done) and delete activities. Stage changes can't be edited or deleted (a 422 on `kind`). |
| `GET /dashboard` | headline figures, the two 12-month series, the open pipeline by stage, the funnel, follow-ups due (by date, then time) and recent activity, with today's date |

**Timelines.** `next_before` holds the time and id of the oldest entry shown, so entries with the same time are neither skipped nor repeated, and a `before` that can't be read gives a 422 on `before`. Each entry has a `follow_up_state`: `overdue`, `today`, `soon` (within 7 days) or `later`.

**Moves.** `POST /deals/{id}/move` takes no probability or close date, so a move to another stage always takes that stage's usual probability, and a move to Won or Lost always takes today's date. With no neighbours, the card goes to the top of the column. The move is refused with a 422 on `position`, "The cards around the drop have moved. Refresh the board and try again.", when a neighbour is the card itself, doesn't exist or is in another stage, or when the two neighbours are in the wrong order or have another card between them. It doesn't check the deal's organization or main contact (concern 3).

**Replies and errors.** Adding a record replies `201`, and deleting one replies `204`. A record that doesn't exist gives a `404` with `{ "detail": "That deal doesn't exist." }`, and so does a list under it, such as `/contacts/{id}/deals`. A save that breaks a rule gives a `422` with a message for each field, for example `{ "errors": { "organization_id": "Choose an organization." } }`. Every validation error takes this form, in plain English ("This is required.", "Enter a number."), keyed by its field, by `record` for an activity's contact or deal, or by `request` when the body itself is wrong. A link to a record that doesn't exist is refused on its field. Text is trimmed before it's saved, and an optional field left blank is saved as empty.

**Transactions.** Each change to a deal and its side effects (stage-change entry, contact becoming a customer) happens in one database transaction, and so does each delete with its unlinking. Every request, reads included, runs in one transaction through `TRANSACTION` in `backend/app/db.py`. It's committed before the reply is sent, so the browser's next request always sees the change, and rolled back on any error. A test fails if a route uses the database another way.

### 2.5 Frontend

Popular libraries, as the stack asks, chosen so the keyboard and accessibility requirements come built in:

| Need | Library |
|---|---|
| Routing | React Router (`react-router`) |
| Server data, caching, instant updates | TanStack Query |
| Tables (sorting, paging handled by the server) | TanStack Table |
| Charts | Recharts, with its keyboard-accessible charts turned on for the revenue and deals-won charts (2.9) |
| Drag-and-drop with keyboard support | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`) |
| Accessible dialogs, menus, pickers, date fields | React Aria Components, with the `en-US` locale, and `@internationalized/date` for its date fields |
| Forms and validation | React Hook Form with Zod, through `@hookform/resolvers` |
| Fonts, bundled | Fontsource (`@fontsource/instrument-sans`, `instrument-serif`, `jetbrains-mono`) |
| Dates | a few functions of its own in `lib/format.ts` for the arithmetic; formatting through `Intl` with `en-US` |

**Routes:** `/` (Dashboard), `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`. Any other address shows "Page not found", and a record that doesn't exist shows "This deal doesn't exist" (or contact, or organization).

**Forms** for adding and editing open in a dialog over the current page, so the table or board stays where it was. The organization picker and the contact picker search as you type, since there can be thousands: the organization picker shows the first 20 matches, and the contact picker the first 50 of the chosen organization's contacts. The deal form fills in the probability when the stage is chosen, and today's date as the close date when Won or Lost is chosen; both can be changed before saving. A new deal's close date starts 30 days from today, or today if it starts at Won or Lost. A `422` reply puts each message next to its field. Search boxes wait 300 ms after the last key before searching.

**Dates** from the API are read as calendar dates, never as midnight UTC, so they don't move a day in time zones west of UTC.

**After a change**, TanStack Query refreshes the data that change affects. When a card is dropped, the pipeline keeps a copy of the board, cancels refreshes in flight and updates its cache straight away. If the move fails it puts the copy back, and otherwise it takes the server's reply. After every move, the board, the deals table and the dashboard are refreshed from the server. A record deleted from its own page is deleted only once that page has closed, so nothing on it asks for the record again, and a list already loading at that moment is asked for again, so it doesn't show the deleted record. A request that fails is tried once more, and data isn't fetched again just because the window gets focus.

### 2.6 Commands

- `npm run dev` runs `scripts/dev.mjs`, which uses only what comes with Node.js:
  1. Checks the Node.js version and that `uv` is on the path, and explains how to install whatever is missing.
  2. Runs `npm install --no-audit --no-fund` if `node_modules/.package-lock.json` is missing or older than `package-lock.json`. Then, on every start, runs `uv sync --frozen`, which installs exactly what `uv.lock` says, from uv's cache when offline (uv fetches Python 3.12 if needed).
  3. Checks that both ports are free (GEN-1).
  4. Starts FastAPI with `uv run --no-sync uvicorn` on port 8000 and waits up to 2 minutes for `/api/health`.
  5. Starts Vite on port 5173, with `strictPort` so it never moves to another port, waits up to 2 minutes for it, and opens the browser.
  6. Shows both servers' output with a label on each line, and stops both on Ctrl+C, when the tests stop it, or when either server stops by itself. On Windows it runs `npm` through the shell, stops the servers with `taskkill /T /F` and opens the browser with `start`.

  Both servers listen on `127.0.0.1`, so only this computer can reach them.
- `npm test` runs `scripts/run.mjs`: Vitest (frontend and scripts), then pytest (backend), then Playwright (end to end). A suite that fails doesn't stop the ones after it. The summary at the end says how each suite went and how long it took, and the command exits with 1 if any test failed. Ctrl+C stops the running suite, and the ones after it show as not run. A test left as `.only` fails the run (Vitest's `allowOnly: false`, Playwright's `forbidOnly`). So does unit test coverage under 80%: Vitest measures `frontend/src` (statements, branches, functions and lines, each on its own) and pytest measures `backend/app` (statements and branches together).
- `npm run check` runs these in the same way, then everything `npm test` runs:
  1. Prettier, ESLint and tsc on the frontend. ESLint uses the recommended rules for JavaScript, TypeScript, React Hooks and accessibility, and its warnings fail too.
  2. `ruff format`, `ruff check` and ty on the backend.
  3. gitleaks three times: on the git history of every branch, on what's staged for the next commit, and on the files on disk. Only the last allows secrets, and only in the `.env` at the root of the repo, which git ignores.

  ESLint and ruff both fail a function with a cyclomatic complexity over 15. If gitleaks isn't installed, its checks fail and say how to install it.
- `npm run check:quick` runs the same checks without Playwright.
- `npm run check:commit` runs ESLint, tsc, `ruff check`, ty and the gitleaks scan of what's staged.
- `npm run format` fixes the formatting, with Prettier and `ruff format`.
- `npm run seed` runs `uv run python -m backend.app.seed`, which empties the database and loads the sample data.

Three hooks run checks without being asked:

- **Before each commit**, lefthook formats the staged files with Prettier and `ruff format` and stages the result, then runs `npm run check:commit`. The commit is refused if anything fails. Unstaged changes in a half-staged file are set aside and put back; if the formatter changes the same lines, the commit is refused and the file is left as it was. ESLint, tsc, ruff and ty read all the code on disk, so a mistake in a file that isn't staged also stops the commit.
- **When Claude Code finishes a turn**, `check-on-stop.mjs` runs `npm run check:quick`. If it fails, Claude gets the output of the checks that failed and keeps working. That happens once a turn: the next time Claude stops, the hook lets it.
- **Before Claude Code edits a file or runs a shell command**, `block-env-edits.mjs` refuses an edit to a file named `.env`, and any shell command that names it, because it can't tell which commands would change it. It doesn't stop the Read tool, or a program that writes `.env` without the command naming it. If the hook itself fails, the edit or command is refused.

**On every push to any branch**, GitHub Actions runs `.github/workflows/ci.yml`, which has one job, `check`, on GitHub's Ubuntu machine. It first installs gitleaks and scans the git history of every branch, so a leaked secret fails the run straight away. Then it installs Node.js 26, the latest uv and the packages the lock files name, and runs `npm run check` with the Google Chrome already on the machine. In CI, Playwright also saves an HTML report, with a trace of each failed test, and a run that fails uploads it as `playwright-report`. The workflow uses no secrets.

`dev.mjs` reads four settings from the environment, so the end-to-end tests start the app the same way the salesperson does: `ACCOUNTABLE_DATABASE` (the database file), `ACCOUNTABLE_BACKEND_PORT` (8000 by default), `ACCOUNTABLE_FRONTEND_PORT` (5173) and `ACCOUNTABLE_OPEN_BROWSER` (on by default; `0`, `false` or `no` turns it off). `frontend/` also has a `build` script, which none of the commands above use.

The database is `data/accountable.db`. Tests use their own file in a temporary folder and their own ports (5180 and 8010, and 5181 and 8011 for a second copy in the restart test), so they never touch the salesperson's data and can run while `npm run dev` is running.

### 2.7 Look and feel

The brand guidelines come first. Where they leave something open, this section decides it.

**Colour tokens** (in `frontend/src/styles/tokens.css`):

| Token | Value | Use |
|---|---|---|
| `--page` | `#F0F4F5` | page background |
| `--panel` | `#FFFFFF` | panels, cards, dialogs |
| `--ink` | Midnight `#073B4C` | text and icons |
| `--ink-muted` | `#4A6B76` | secondary text (5.7:1 on white, 5.2:1 on the page) |
| `--sea-green` | `#06D6A0` | primary buttons (Midnight text, 6.4:1), New stage, chart marks |
| `--marigold` | `#FFC145` | Qualified stage, chart marks |
| `--coral` | `#F78C6B` | Proposal stage, chart marks |
| `--cerulean` | `#118AB2` | Negotiation stage, chart marks, focus ring |
| `--raspberry` | `#EF476F` | late and overdue marks, large figures only |
| `--sea-mist` | `#CDD8DB` | Lost stage, chart gridlines, disabled controls, text on the Midnight sidebar (8.3:1) |
| `--ink-on-dark-muted` | `#9DB3B9` | secondary text on Midnight (5.6:1) |
| `--well` | `#F3F6F7` | cards inside white column panels, every other row, hover |
| `--sea-green-text` | `#037A5B` | Sea Green as small text (5.3:1) |
| `--marigold-text` | `#8A5A00` | Marigold as small text (5.9:1) |
| `--coral-text` | `#B4471F` | Coral as small text (5.4:1) |
| `--cerulean-text` | `#0B6E8F` | links, and buttons with white text (5.8:1) |
| `--raspberry-text` | `#C42350` | "Late" and "Overdue", and Delete buttons with white text (5.7:1) |

Each brand colour also has a tint, 20% of the colour on white, for badges and highlighted rows. Midnight text on every tint is above 9:1.

**Stages:** New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight, Lost Sea Mist (concern 2). A stage shows as a coloured dot with its name in Midnight, on a badge, column heading or chart.

**Contact statuses:** Lead, Qualified and Customer badges are pill-shaped with a tint and Midnight text: Lead on the Cerulean tint, Qualified on the Marigold tint, Customer on the Sea Green tint. Stage badges have the dot and no tint, so they look different (concern 11).

**Type:** Instrument Sans for everything, at 14px for tables and forms, 16px for body text, and 20, 24 and 32px for headings, in weights 400, 500 and 600, and 700 for the letter in the sidebar's Sea Green mark. Instrument Serif only for accents; the chosen design doesn't use it. The dashboard's headline figures are Instrument Sans in weight 600, with this month's revenue at 56px. JetBrains Mono for money, counts, percentages and dates everywhere else (tables, cards, charts, the board's totals), with tabular figures so columns of numbers line up.

**Surfaces:** white panels with 14px rounded corners, cards with 10px, and no outlines. On the pipeline each column is a white panel, and its cards are `--well` until hovered, when they turn white with a soft shadow. Dialogs have a soft shadow too. No borders on one edge of anything, and no line across the top of the page. Table rows are separated by a faint stripe on every other row and a tint on hover, not by lines. No gradients: the area under the revenue line is a flat 6% Midnight.

**Layout:** a fixed Midnight sidebar on the left, the full height of the window, with the name Accountable in white beside a Sea Green mark, and the five sections in Sea Mist. The current section is a solid Sea Green block with Midnight text. Each page has its title and main buttons at the top, on the page background, then its panels. The content is at most 1440px wide and centred on wider screens. Spacing uses steps of 4px (4, 8, 12, 16, 24, 32).

**Buttons:** fully rounded. The main action is Sea Green with Midnight text. Other buttons are white with Midnight text. Delete is `--raspberry-text` with white text. Every control shows a 2px Cerulean focus ring with a small gap when reached by keyboard.

**Links:** `--cerulean-text`. A link inside a sentence is also underlined (1px, 2px below the text, 2px thick on hover): in recent activity ("Email with …"), in follow-ups ("Contact: …"), on a contact's timeline ("On deal: …"), in the line under a page's title, and in paragraphs. Colour alone can't set these apart. Beside Midnight text a link would need 3:1, and no colour that's also 4.5:1 on white reaches it. Beside `--ink-muted` text the link colour is just as light, so only its hue differs. Links that stand alone, such as names in tables, the sidebar and panel links, aren't underlined.

**Charts:** charts of won deals use the Won colour, Midnight, with the current month in Sea Green. Charts by stage use the stage colours. Otherwise brand colours for marks, `--ink-muted` for axis labels in JetBrains Mono, Sea Mist gridlines, and tooltips that show the full figure with its currency. Axes count up in round steps, such as $0, $100K, $200K.

**Copy:** buttons say what they do ("Add deal", "Save", "Delete", "Log activity"). Empty states say what's missing ("No follow-ups due in the next 7 days."). No exclamation marks anywhere.

### 2.8 Screens

Mockup 2 shows the dashboard and the pipeline. The other screens follow its style. Each screen needs at least this:

- **Dashboard:** a first panel with this month's revenue as the large figure, the other three headline figures under it, and the revenue line chart beside them; the open pipeline as one bar split by stage, with each stage's value, share, count and expected revenue under it; the deals-won bar chart and the funnel side by side; then follow-ups, grouped into Overdue, Today and Next 7 days, each with a button to mark it done, beside recent activity grouped by day. Every figure links to the screen it comes from where that makes sense, such as open pipeline to the board.
- **Organizations, Contacts, Deals:** page title with the add button; one panel with the search box (and the status filter on Contacts), the table, and paging under it.
- **Organization page:** name, industry and website at the top with Edit and Delete; the open pipeline, expected revenue, won revenue and number of contacts as figures; a panel of details and notes; tables of contacts and deals, each with its own add button.
- **Contact page:** name with status badge, job title and organization at the top with Edit and Delete; a panel with email (a `mailto:` link), phone and organization; their deals; their timeline with the log-activity form at the top.
- **Deal page:** name with stage badge at the top with Edit and Delete; value, probability, expected revenue and close date as figures; organization and main contact as links; the warning from concern 3 when it applies; the timeline with the log-activity form.
- **Pipeline:** the page title with an Add deal button; a Midnight band with the board's total value, expected revenue, open deals and deals "Running late", and a line on how to move cards; six white column panels side by side, scrolling sideways if they don't fit, each with its dot, name, count, totals and add button; each column scrolls on its own when it's long. Cards show the deal's name, organization, value, probability with a thin meter in the stage colour, close date and the main contact's initials. While a card is dragged it lifts and tilts slightly, its old place fades, and a Sea Green tint shows where it will land.
- **Timeline entries:** an icon for the type, the description, the date and time, "On deal: …" on a contact's timeline when it comes from a deal, and the follow-up date with a done checkbox when there is one. Overdue follow-ups are marked "Overdue" in `--raspberry-text`. Logged entries have Edit and Delete in a small menu. A "Show more" button loads older entries.

### 2.9 Keyboard and accessibility

- Proper page landmarks (`nav`, `main`) and one `h1` per page, with a skip link at the top that goes straight to the main content.
- Every action can be reached with Tab and shows a focus ring. Nothing depends on hovering.
- Dialogs keep focus inside them, close with Escape and return focus to where it was.
- Sortable headings are buttons and say which way they're sorted.
- Pipeline moves work as in PIPE-4, with dnd-kit's keyboard sensor and spoken messages such as "Picked up Northgate renewal. Proposal, position 3 of 12."
- The revenue and deals-won charts can be read with the keyboard through Recharts' accessible charts. The funnel's figures are a plain list beside its drawing, which is hidden from screen readers. The headline figures are plain text.
- Colour is never the only sign: late deals and overdue follow-ups have the word as well as the colour, and links inside a sentence are underlined (2.7).

### 2.10 Performance

- The server does all searching, sorting and paging, using the indexes in 2.3, so a table is one page of rows and one count.
- The dashboard is a handful of grouped queries in the database, not a loop in Python.
- The pipeline is one query that returns small cards (concern 7).
- Timelines load 50 entries at a time, with "Show more".
- TanStack Query keeps the last page on screen while the next one loads, so paging doesn't flash.

### 2.11 Testing

`npm test` runs all three kinds of test (2.6). Each part of the product has tests:

| What | Covered by |
|---|---|
| Starting with one command, with sample data on every screen (GEN-1 to GEN-5) | the end-to-end tests start the app with `scripts/dev.mjs` and visit every screen; Vitest tests of `scripts/checks.mjs` check the missing-tool messages, when to install, and the Windows commands |
| Records, their rules and deleting (1.2), kept after a refresh and a restart, and reset (GEN-4, GEN-6) | pytest for every rule in 1.2 and for DEL-1 to DEL-5; end-to-end for each table, a refresh, a second start on the same database and `npm run seed` |
| Tables, the status filter and each record's page (1.3, 1.5 to 1.7) | pytest for search, sort, paging and validation; end-to-end for each table, the filter and each record's page |
| The pipeline (1.8) | pytest for the move rules and positions; Vitest for the instant totals and what a screen reader hears; end-to-end drags with the mouse and the keyboard, then a refresh |
| Timelines and follow-ups (ACT-1 to ACT-6) | pytest for the timeline query and the 7-day window; end-to-end for logging, editing, deleting and marking done |
| The dashboard (1.4) | pytest against known data with a fixed date; end-to-end checks that its figures match the API, and that a deal won and a follow-up logged show up |
| Keyboard, contrast, formatting, offline (GEN-9 to GEN-12, 2.9) | end-to-end runs with the keyboard alone, axe-core on every screen and dialog, a test with short names that checks links inside sentences on any date, Vitest for the formatting functions, and a test with the network blocked |
| Speed (GEN-7) | an end-to-end test that times each screen with the large data set, and a pytest guard that each reply with the large data set takes under 300 ms |
| The look (2.7, 2.8) | Playwright screenshots of the dashboard and pipeline at 1440 by 900, compared by eye with mockup 2 |

Vitest also shows each page, table, form and dialog in jsdom with made-up replies from the server, which covers what's hard to cause end to end, such as a server that can't be reached.

Every end-to-end test fails on a browser console error, apart from a refusal the test causes on purpose, and runs axe-core on each screen it opens. The Playwright tests use the installed Google Chrome, one at a time with no retries, at 1440 by 900. They start their own backend and frontend on their own ports, with their own database in a temporary folder (or the one in `ACCOUNTABLE_E2E_DATABASE`). The backend tests give each test its own database and fix today at Nov 25, 2026 unless a test sets another date. Vitest runs in the America/Los_Angeles time zone, so dates are tested west of UTC.

Some things are checked by hand: the screens against mockup 2 and section 2.7; Firefox, Safari and Edge at 1280 pixels wide, since the automated tests use Chrome only; a start with the internet off (GEN-3); and every section and action used in a real browser, as a salesperson would, with no errors in the browser's console.

## Concerns

Questions that the requirements left open, and how each was settled. All 13 were agreed on Nov 25, 2026.

1. **Two brand colour pairs fail WCAG AA for normal-size text.** GEN-9 requires AA, and AA needs 4.5:1 for normal text. White on Cerulean is 3.96:1 and white on Raspberry is 3.62:1. Midnight on Raspberry is 3.34:1. As text on white, Cerulean is 3.96:1 and Raspberry is 3.62:1. Sea Green (1.89:1), Marigold (1.62:1) and Coral (2.35:1) are far too light for text on white. The brand already says to darken Sea Green and Marigold for text. **Decision:** the same goes for all five. The brand colours are used as they are for fills, dots, chart marks and large text, and a darker shade of each is used for small text and for buttons with white text (section 2.7). Every darker shade reaches at least 4.8:1 on white and on the page background.
2. **There are six stages and five brand colours.** The brand gives pipeline stages as its example of the colour order. **Decision:** the four open stages follow that order (New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean). Won is Midnight and Lost is Sea Mist. Raspberry is kept for things that need attention (late deals and overdue follow-ups), so it only ever means one thing. A palette check found Qualified (Marigold) and Proposal (Coral) close in colour (ΔE 14.5, where 15 is the usual minimum). These colours were kept as they are, since every stage also shows its name.
3. **A deal's main contact can move to another organization.** A deal's main contact must work at the deal's organization (DEAL-2), but a contact's organization can be changed after the deal is saved. **Decision:** the link is kept. The deal page says "Main contact no longer works at this organization", and saving a change to the deal asks for a main contact who works there, or none. The same applies when a deal's organization is changed in its form: the main contact field is cleared unless they work at the new organization. A move on the pipeline board isn't a form, so there's nowhere to ask: the move goes ahead, for this deal and for a deal with no organization (DEAL-10), and the deal's form asks the next time it's saved. A deal won on the board makes its main contact a customer even if they've moved.
4. **A deal's activities follow its current main contact.** A deal's activities appear in its main contact's timeline (ACT-4). **Decision:** this is worked out when a timeline is shown, so if the main contact changes, the deal's whole history moves to the new contact's timeline. The deal's stage-change entries go there too, labelled with the deal's name, because they are part of the deal's timeline.
5. **"How much value reaches each stage" needs a definition.** Deals can skip stages, and lost deals drop out at different points. **Decision:** each deal records the furthest stage it has reached (DEAL-11). For deals created in the last 12 months, the funnel shows the total value of the deals that reached each stage or a later one, ending with Won. Only a deal that's won now counts at Won. A lost deal counts up to the furthest open stage it reached, and a deal that was won and then lost or reopened counts up to Negotiation.
6. **"Every screen opens in under a second" with `npm run dev`.** The salesperson runs the app with the development servers, which are slower than a production build. The very first start is slower still while it installs packages and prepares the frontend. **Decision:** the target applies after the app has started, to every screen opened from inside the app and to a browser refresh. It is measured by an end-to-end test against the development servers with the large data set.
7. **The pipeline board could hold about 500 open deals at the target data volume.** Drag-and-drop libraries slow down with that many cards. **Decision:** the board shows every open deal, with simple cards. The performance test covers the board, and it opens in under a second with every card drawn, so long columns don't need to render only the cards on screen.
8. **`npm run dev` on a fresh copy of the repo.** Nothing is installed yet, so the script can't use any npm package to get started. **Decision:** `npm run dev` runs a small script that uses only what comes with Node.js. It checks for Node.js and uv and explains in plain English what's missing. It installs the npm and Python packages if they're missing or out of date, then starts both servers.
9. **Close dates.** Late deals depend on a close date, so a deal without one could never be late. **Decision:** every deal has a close date. The new-deal form fills in 30 days from today, which can be changed. A won or lost deal moved back to an open stage keeps its close date, which becomes its expected close date again.
10. **Probability on won and lost deals.** **Decision:** a won deal is always 100% and a lost deal is always 0%. The probability can only be set by hand on an open deal.
11. **Contact status "Qualified" and deal stage "Qualified" share a name.** **Decision:** the names stay as they are, and status badges and stage badges look different, so the two aren't confused.
12. **Chart colours on white.** Sea Green, Marigold and Coral marks have less than 3:1 contrast with white. GEN-9 asks for text contrast, which the charts meet, and WCAG's 3:1 rule for chart marks isn't part of it. **Decision:** every chart has labelled values or tooltips, and its figures can be read from the keyboard or by a screen reader (2.9).
13. **"Today" is the computer's own date.** The sample data is dated relative to the day it's seeded, so after a few months it looks old until `npm run seed` is run again. **Decision:** follow-ups and close dates are calendar dates in the computer's time zone.
