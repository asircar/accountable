# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Tests

- Run `npm test` before saying a piece of work is done, and fix what fails until it passes. It takes about 3 minutes.
- It runs Vitest (frontend and scripts), then pytest (backend), then Playwright (end to end, in Google Chrome). A failing suite doesn't stop the others. The summary at the end lists each suite, and the command exits with 1 if any test failed.
- To run one suite: `npm run test -w frontend`, `uv run pytest` or `npm run test -w e2e`.
- A test left as `.only` fails the run.
- The tests use their own database and ports, so they can run while `npm run dev` is running.
