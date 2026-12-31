# Status

The MVP is built, following all eight phases of `docs/changes/mvp/plan.md`, and `npm run check` passes. The Test stage comes next: checking it by hand, as a salesperson would.

## Install once

Accountable needs two programs, installed once. Checking changes to the code needs a third.

1. **Node.js 24 or later.** Download the LTS version from https://nodejs.org and run the installer. To check it, open a new terminal and type `node --version`.
2. **uv**, which runs the Python backend.
   - Mac or Linux, in a terminal: `curl -LsSf https://astral.sh/uv/install.sh | sh`
   - Windows, in PowerShell: `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`

   Then open a new terminal, so it can find uv.
3. **gitleaks**, which looks for secrets in the code. `npm run check`, `npm run check:quick` and every commit need it.
   - Mac: `brew install gitleaks`
   - Windows: `winget install Gitleaks.Gitleaks`
   - Linux: download it from https://github.com/gitleaks/gitleaks/releases

## Run it

In a terminal, in the `accountable` folder:

- `npm run dev` starts Accountable and opens it in the browser at http://localhost:5173. The first time, it installs everything else it needs, which takes a few minutes and needs the internet. After that it works offline. Press Ctrl+C to stop it.
- `npm run seed` resets the data to the sample data. Everything you've changed is lost.
- `npm test` runs every test: Vitest, then pytest, then Playwright in Google Chrome. It takes about three minutes. All three run even when one fails, the summary at the end says how each went, and the command fails if any test failed. The tests use their own database and ports, so they never change your data, and they can run while `npm run dev` is running.
- `npm run check` checks the code's formatting, lint rules, complexity and types, looks for secrets, then runs every test. It takes about three minutes. `npm run check:quick` leaves out the end-to-end tests and takes about 20 seconds.
- `npm run format` fixes the formatting.
- `git commit` formats the staged files, then checks lint rules, types and secrets, in about 5 seconds. It refuses the commit if a check fails. `npm install` sets this up, and `npm run dev` runs it when it's needed.

Your data is kept in `data/accountable.db`. If you start Accountable with no database there, it makes one with the sample data.

## Done

- Plan: `docs/changes/mvp/intent.md` updated with the answers from the interview (deleting, required links, close dates, stage probabilities, timelines, follow-ups, Won and Lost columns, sample data, setup, fonts, dates, browsers, data volume, accessibility).
- Design, part 1: `docs/spec.md` written, with the requirements, the design and 13 concerns at the top. All 13 concerns agreed. `docs/changes/mvp/intent.md` now says a deal's stage changes also show on its main contact's timeline.
- Design, part 2: three mockups of the dashboard and pipeline in `docs/mockups/` (`1-open-plan`, `2-midnight-frame`, `3-ledger`), each an HTML file with a screenshot of each screen. They share their sample figures through `docs/mockups/mockup-data.js`.
- Design, part 3: mockup 2, Midnight frame, chosen on Nov 25, 2026, with the stage colours as they are. `docs/spec.md` (sections 2.7 and 2.8) now describes its look.
- Build, part 1: `docs/changes/mvp/plan.md` written, with the files that change, eight phases of work, 17 risks and the tests that prove it.
- Build, phase 1: the skeleton and the commands. `npm run dev` checks for Node.js and uv, installs what's missing, checks the ports, starts the backend and frontend, and opens the browser.
- Build, phase 2: the backend's records, rules and deleting, with search, sort and paging, every rule in spec 1.2, and timelines.
- Build, phase 3: the backend's sample data, pipeline and dashboard. With the large data set, every reply takes under 10 ms.
- Build, phase 4: the Organizations, Contacts and Deals tables, with search, sort, paging, the status filter, and dialogs to add, edit and delete, all kept in the address.
- Build, phase 5: the organization, contact and deal pages, and timelines where activities are logged, edited, deleted and followed up.
- Build, phase 6: the pipeline board. Cards move with the mouse or the keyboard, the totals change straight away, a refused move puts the card back, and winning a deal says when its contact becomes a customer.
- Build, phase 7: the dashboard, as in mockup 2: headline figures, the revenue line, deals won, the pipeline bar, the funnel, follow-ups and recent activity.
- Build, phase 8: axe-core checks on every screen and dialog, a run-through with the keyboard alone, a test with the network blocked, and a timing test with the large data set (every screen opened in under 510 ms).
- Build, after the MVP: `npm test` runs through `scripts/run.mjs` (`scripts/test.mjs` until the checks were added), which runs all three suites even when one fails and exits with 1 if any test failed. A test left as `.only` now fails the run. `AGENTS.md` says to run `npm test` before calling work done.
- Build, checked against mockup 2: the dashboard and pipeline screenshotted with Playwright at 1440 pixels wide beside the mockup, and their elements measured. The pipeline already matched. On the dashboard, both charts now count up their axes in round steps as the mockup does ($0, $100K, $200K rather than $90K, $180K), with the mockup's margins and plot heights, and the revenue gridlines run on under this month's label. The funnel's label column and percentage pills, and the follow-up circles (20px, inside the 24px button WCAG 2.2 needs), are the mockup's sizes too.
- Harness, the docs: `intent.md` and `plan.md` moved into `docs/changes/mvp/`, unchanged. `docs/spec.md` now describes the whole product as it is: the problem from the intent at the top, the requirements and design, and the 13 concerns at the end, with the same IDs, section numbers and concern numbers the code cites. It also takes in what was only in the plan, the review fixes and this file's notes, and was checked against the code and corrected where the two differed. `AGENTS.md` says to read `docs/spec.md` first and only the current branch's `docs/changes/<branch name>/`. `docs/REVIEW.md` flags code that `docs/spec.md` doesn't describe.
- Fix, links inside sentences: on Dec 21, 2026, `npm test` failed 3 end-to-end tests (`accessibility.spec.ts:8`, `dashboard.spec.ts:11`, `shell.spec.ts:23`) on axe-core's `link-in-text-block`, for "Email with Zoe Ivers" in recent activity. axe counts a link as inside a sentence when the text around it is longer than the link, and the sample data is dated relative to today, so it failed only on days a short name came up. Links were coloured, not underlined, and colour alone can't do it here (spec 2.7). Links inside a sentence are now underlined in `global.css`: recent activity, follow-ups, "On deal: …" on timelines, the line under a page's title, and paragraphs. axe passed the ones beside `--ink-muted` text only because the two colours are equally light. A new test in `accessibility.spec.ts` makes records with short names, so axe sees the problem on any date, and checks the underline on the links axe can't judge. It failed before the fix and passes after it.
- Harness, the standards: `AGENTS.md` points to `docs/STANDARDS.md`, and `docs/REVIEW.md` has a pass that checks changes against it.
- Harness, the checks: `npm run check`, `npm run check:quick` and `npm run format`, described in `docs/spec.md` (section 2.6). What they found is fixed in the code, with no rule turned off. The one exception, agreed on Dec 28, 2026: `jsx-a11y/no-autofocus` allows the 4 `autoFocus` lines inside dialogs, each with a comment that says why. Unit test coverage went from under 80% to about 99% of the frontend's statements, and is 97% for the backend. A card on the pipeline is now a `div` rather than an `article`, because an `article` can't act as a button, and the end-to-end tests find cards by `data-deal-id`. Otherwise the app looks and behaves as it did. Three end-to-end tests were at fault and are fixed. The one that deletes Northgate Logistics expected "1 deals" on dates when the sample data gives it just one. The one for the Back button sometimes read a row before the next page had arrived. The timing test counted the time Playwright took to fill the search box, and once went over its 1-second limit, which hasn't changed.
- Harness, the hooks: a lefthook pre-commit hook, and two Claude Code hooks in `.claude/settings.json`, one that runs `npm run check:quick` at the end of a turn and one that blocks edits to `.env`. They're described in `docs/spec.md` (section 2.6). The commit hook was tested with real commits in a copy of the repo, and the other two in real Claude Code sessions. `scripts/agent-hooks.test.mjs` tests those two as well.
- Harness, CI: `.github/workflows/ci.yml` scans for secrets, then runs `npm run check`, on every push to any branch, described in `docs/spec.md` (section 2.6). Its commands were tested on a Mac in a fresh clone: every check passed, the scan failed on a made-up key on another branch, and a test failed on purpose left a report with its trace. Its first run on GitHub, on Dec 31, 2026, failed one end-to-end test, on the bug below.
- Fix, deleting a record from its own page: on a slow computer, the page could still be open when the delete was done, and asked for the deleted record again, which logged a 404 in the browser's console. It showed up on GitHub (`records.spec.ts`, "deleting from a record's own page goes back to the list"), and every time with the browser slowed six times. The page now closes before the delete is sent (`RecordEditors.tsx`), and a list that was already loading is asked for again (`refresh.ts`), because it could still show the deleted record. Three end-to-end tests on a slowed browser, for organizations, contacts and deals, and one unit test cover it. All four failed without the fix.
- Harness, the improvement step: `docs/IMPROVE.md` says how to improve the harness after each change, and `AGENTS.md` says to follow it at Deploy, after the review fixes and before the merge.

## Notes from the build

- Choices from `docs/changes/mvp/plan.md` that were kept: a port already in use stops `npm run dev` with a plain message (risk 3); a deal with no organization can still be moved on the board, and its form asks for one on the next save (risk 12); date fields are typed as 11/24/2026 (risk 13).
- Chrome logs a refused request, such as the 422 sent when a name is already taken, as a console error saying "Failed to load resource". That's the browser reporting an expected reply, and a web page can't turn it off. The tests let it through only where a test causes the refusal on purpose.
- The dashboard has no "Log activity" button, unlike the mockup. Logging needs a contact or deal, so it happens on their pages.
- Other differences from mockup 2 that were kept: follow-ups say "Overdue" or "Today" under the date, as DASH-6 asks; body text is 16px, as spec 2.7 says, where the mockup uses 15px; a card's close date is 11px rather than 11.5px, so a "Late" pill, the date and the initials fit on one line; and cards sit 2px in from their column's edge, so the keyboard focus ring isn't cut off.
- Every API route commits its transaction before it replies, through `TRANSACTION` in `backend/app/db.py`. FastAPI's default ends a dependency after the reply, which let the browser's next request read data from before the save; a test now fails if any route uses the database another way.
- pytest prints one warning, that Starlette's test client would rather use the newer `httpx2` package. It doesn't affect the tests.

## Known bugs

Found while adding the checks. All were there before, and none is fixed yet.

- Search boxes can lose typing. A space typed just before a pause is dropped, so "dana", a pause, then "ortiz" searches for "danaortiz". A letter typed just as a search starts can be dropped too.
- When a card is moved with the keyboard into a column that has cards, a screen reader can hear a place one further down than the card's own, such as "position 2 of 3" for a card that then drops at position 1 (PIPE-4).
- In the deal form's main contact picker, and in an organization picker that can be emptied, the remove and show buttons share an id, so a screen reader reads the wrong name for the second. The remove button also opens the list.

## Review findings

From the review of `mvp` against `main` with `docs/REVIEW.md`. All of them are fixed (see below).

- Important: `PATCH /api/deals/{id}` with `"probability": null` returned a 500 (NOT NULL column). It now returns a 422 on the probability field.
- Important: a deal value past the database's integer range returned a 500. Values are now limited to $1,000,000,000,000, with a message on the field.
- Nit: on a stage change, a probability or close date equal to the saved one was treated as not set by hand (DEAL-4, DEAL-5). A value sent in the same save is now always used; the deal form already fills in the new stage's usual probability.
- Nit: any text was accepted as an organization website. It now has to look like a web address, with a message on the field.
- Found while testing: 6 Playwright tests failed, with or without the fixes above. The sample data's random choices shift with the day of the month, and seeded on Dec 2 Northgate Logistics got no deals, which those tests expect it to have. The first deals now go one to each organization, so every organization has at least one deal on any date. The timing test also opened the first deal by stage, which can have no timeline entries; it now picks one that has some.
- Nit, kept: `POST /deals/{id}/move` doesn't check the main contact's organization. This is plan risk 12, chosen on purpose.

## Next

- Test: the checks by hand in `docs/changes/mvp/plan.md` (Proof, "Checked by hand"): Firefox, Safari and Edge at 1280 pixels wide, one start with the internet off, the screens against the mockup, and every section and action used as a salesperson would, with the browser's console open.
