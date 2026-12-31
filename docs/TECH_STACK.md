This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in a local SQLite database file, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

For now it runs locally. Later, Supabase will provide sign-in and the database, and the app will be deployed to Render.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails
- `npm run check` runs every check on the code, then all the tests, and fails if any of them fails
- `npm run check:quick` does the same without the end-to-end tests
- `npm run check:commit` runs only the lint rules, the types and the scan for secrets in what's staged. Each commit runs it
- `npm run format` fixes the formatting
- `npm run seed` resets the database to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data.

The checks use:

1. Prettier and ESLint for the frontend, with the recommended rules for TypeScript, React Hooks and accessibility (`typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`)
2. ruff for the backend's formatting and lint rules
3. tsc for the frontend's types and ty for the backend's
4. gitleaks for secrets, in the files and in the git history. It's a program of its own, so it's installed once, by hand
5. Vitest and pytest coverage, at least 80% for the frontend and for the backend

lefthook runs the pre-commit hook, set up in `lefthook.yml`. It's an npm package, and `npm install` puts the hook in place.

GitHub Actions runs `npm run check` on every push to any branch, set up in `.github/workflows/ci.yml`.

ESLint and ruff also fail a function with a cyclomatic complexity over 15.

`allowScripts` in the root `package.json` lets lefthook's install script run, which is what puts the hook in place.

Two things in the root `package.json` are there for ESLint:

- TypeScript 6. `typescript-eslint` doesn't work with TypeScript 7 yet, so ESLint reads the code with 6, while `frontend/` keeps 7 for tsc.
- An override for `eslint-plugin-jsx-a11y`. It works with ESLint 10 but says it needs 9 or earlier, and without the override npm refuses to install them together.
