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

## Tests

- Run `npm test` before saying a piece of work is done, and fix what fails until it passes. It takes about 3 minutes.
- It runs Vitest (frontend and scripts), then pytest (backend), then Playwright (end to end, in Google Chrome). A failing suite doesn't stop the others. The summary at the end lists each suite, and the command exits with 1 if any test failed.
- To run one suite: `npm run test -w frontend`, `uv run pytest` or `npm run test -w e2e`.
- A test left as `.only` fails the run.
- The tests use their own database and ports, so they can run while `npm run dev` is running.
