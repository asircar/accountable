# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it is today: the problem it solves, what it does and how it's built.

- `docs/changes/<branch name>/`: one folder for each change, named after its git branch, with the change's `intent.md` (what it's for) and `plan.md` (how it gets built). Read only the current branch's folder. The other folders are past changes, kept for history, so don't read them.
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STANDARDS.md`: how code is written here. Read it before writing or changing code
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`

## Checks and tests

- Run `npm run check` before saying a piece of work is done, and fix what fails until it passes. It takes about 3 minutes.
- It runs Prettier, ESLint and tsc (frontend), ruff format, ruff check and ty (backend), gitleaks (secrets, in the whole repo), then `npm test`. A failing check doesn't stop the others. The summary at the end lists each check, and the command exits with 1 if any failed.
- `npm run check:quick` leaves out the end-to-end tests and takes about 20 seconds, so use it while you work.
- `npm run format` fixes the formatting of the frontend and the backend.
- Each commit formats the staged files, then runs `npm run check:commit`: lint, types and gitleaks, without the tests. If it refuses a commit, fix the cause. Don't skip it with `--no-verify`.
- Each push to GitHub runs `npm run check` in GitHub Actions, on Linux (`.github/workflows/ci.yml`).
- In Claude Code, `npm run check:quick` runs when you finish a turn, and a failure comes back to you once to fix.
- Never edit `.env`: tell the user what to change in it. In Claude Code, a hook blocks edits to it and shell commands that name it.
- `npm test` runs Vitest (frontend and scripts), then pytest (backend), then Playwright (end to end, in Google Chrome). It also fails if unit tests cover less than 80% of the frontend or the backend.
- To run one suite: `npm run test -w frontend`, `uv run pytest` or `npm run test -w e2e`.
- A test left as `.only` fails the run.
- The tests use their own database and ports, so they can run while `npm run dev` is running.
