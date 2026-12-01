# Personal Expense Tracker

A small full-stack personal expense tracker for recording, reviewing, filtering and summarising expenses in INR. It uses a plain HTML/CSS/JavaScript dashboard backed by an Express API and a persistent SQLite database.

## Completed features

- Add expenses with a required title, positive INR amount, category, date and optional note.
- Defaults new expense dates to the local current date.
- Uses exactly six categories: Food, Transport, Shopping, Bills, Entertainment and Other.
- Lists expenses newest date first and shows title, note, category, date and amount.
- Edit and delete expenses, with a custom accessible delete confirmation modal.
- Shows the current month's total and all-category breakdown.
- Combines category, from-date, to-date and case-insensitive partial-title filters.
- Handles empty lists, invalid inputs, reversed date ranges, API errors and loading states.
- Uses floating success/error notifications and safe text rendering for user-entered content.
- Keeps the last successfully applied filter state separate from unvalidated filter form values.
- Persists data locally across server restarts.

## Technology stack

- Node.js — server runtime and built-in `node:sqlite` database API.
- Express 5 — small HTTP API and static-file server.
- SQLite — durable single-file storage with no separate database service.
- Plain HTML, CSS and browser JavaScript — no frontend build step or additional frontend dependencies.

This stack keeps the assessment project easy to run, inspect and maintain. SQLite is appropriate for a single-user local tracker; a production multi-user application would need stronger concurrency, authentication and deployment infrastructure.

## Prerequisites and setup

The project was tested with Node.js **v24.6.0** and npm. Node.js 24.x is recommended because the application uses the built-in `node:sqlite` API.

From a fresh clone:

```bash
git clone https://github.com/MosyDon/expense-tracker.git
cd expense-tracker
npm ci
npm start
```

Open <http://localhost:3000> in a browser. The server creates `data/expenses.db` and its parent directory automatically on first start. The generated database is ignored by Git.

For the automated backend test:

```bash
npm test
```

## Project structure

```text
expense-tracker/
├── public/
│   ├── app.js          # Dashboard state, API calls, validation and rendering
│   ├── index.html      # Dashboard forms, summary, list and modal markup
│   └── styles.css      # Responsive dashboard, toast and modal styling
├── src/
│   ├── app.js          # Express routes and static public-folder hosting
│   ├── db.js           # SQLite connection and automatic schema creation
│   └── validation.js   # Expense, amount, date, category and filter validation
├── test/
│   └── smoke.test.js   # Temporary-database CRUD, filter and summary smoke test
├── server.js           # HTTP server entry point; default port 3000
├── package.json        # Scripts and Express dependency
├── package-lock.json   # Locked dependency tree for reproducible installs
└── .gitignore          # Dependencies, generated databases, logs and secrets
```

## Database and technical decisions

The `expenses` table contains:

| Column | Purpose |
| --- | --- |
| `id` | Unique auto-incrementing expense ID |
| `title` | Required text, maximum 100 characters |
| `amount_paise` | Positive integer amount in paise |
| `category` | One of the six required categories |
| `expense_date` | Valid `YYYY-MM-DD` date |
| `note` | Optional text, maximum 1,000 characters |
| `created_at` | SQLite creation timestamp |

Amounts are converted to integer paise before storage to avoid floating-point rounding problems. All database values supplied by the client use parameterized SQL queries. SQLite constraints provide an additional database-level guard for amount and category values.

The frontend maintains two filter concepts: the current values visible in the filter form and `appliedFilters`, which is updated only after a valid filter request succeeds. Add, edit and delete refresh the list using `appliedFilters`, so invalid draft dates cannot make a valid expense disappear. Clearing filters resets both.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/expenses` | Create an expense |
| `GET` | `/api/expenses` | List expenses, newest date first |
| `PUT` | `/api/expenses/:id` | Partially edit an expense |
| `DELETE` | `/api/expenses/:id` | Delete an expense |
| `GET` | `/api/summary` | Return current-month total and category totals |

`GET /api/expenses` supports combined query parameters:

- `category=Food`
- `from=YYYY-MM-DD`
- `to=YYYY-MM-DD`
- `title=partial%20title`

Amounts in API responses include formatted INR `amount`/`total` strings and integer `amountPaise`/`totalPaise` values. Invalid data returns HTTP 400, missing records return HTTP 404, creation returns HTTP 201, deletion returns HTTP 204, and successful reads/updates return HTTP 200.

## Verification

### Automated verification

`npm test` completed successfully:

- 1 test passed
- 0 tests failed
- Covered CRUD, combined filtering, validation, empty results, missing-record deletion and current-month summary behavior.

`node --check public/app.js` completed successfully. Editor diagnostics reported no errors in the frontend files.

### Manual verification

Manual testing confirmed:

- Expense creation, listing and newest-date sorting.
- Editing, deletion and persistence after restart.
- Optional notes and all six categories.
- Monthly totals and category breakdowns.
- All supported filters and invalid-input handling.
- Custom confirmation modal, floating notifications and safe user-entered text rendering.
- CRUD operations while invalid filter values remain in the filter form.

## Trade-offs and skipped features

The implementation intentionally avoids authentication, accounts, pagination, recurring expenses, exports, charts, server-side sessions, a frontend framework and a separate ORM. These were outside the assessment scope and would add complexity without improving the required local tracker workflow.

## Known limitations

- Node.js currently reports `node:sqlite` as an experimental feature; this is expected for the selected built-in API.
- The default server port is 3000. If it is already occupied, start with another port, for example `set PORT=3001 && npm start` on Windows Command Prompt or `$env:PORT=3001; npm start` in PowerShell.
- The application is designed for local, single-user use and has no authentication or multi-user conflict handling.
- The README's clone URL is a placeholder until the repository is published.

## AI-assisted development

AI assistance was used to help scaffold, implement and review the application. The resulting source code, tests and behavior were checked against the assessment requirements, with automated tests and manual browser verification reported separately above.
