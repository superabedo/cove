# Cove

[Try the live demo](https://superabedo.github.io/cove/) · [Build and test results](https://github.com/superabedo/cove/actions/workflows/verify.yml)

The demo uses fictional data and saves changes in your browser. Account features require the server described below.

A personal finance dashboard for tracking cash flow in Canadian dollars. Choose a month to compare income and expenses, explore category spending, and see how much room is left in each budget.

![Cove with fictional data](docs/overview.png)

## Browser demo

Use Node.js 24 to build a standalone demo with fictional transactions.

```sh
cd web
npm ci
npm run build -- --mode demo
```

Open `web/dist/index.html` in a browser. Changes stay in browser storage. Use the circular arrow to reset the demo. Return to the repository root before following the server instructions below. Always rebuild with `npm run build` before packaging the Java application.

## Run from source

From the folder containing pom.xml, create a plain-text file named .env with one line, DB_PASSWORD= followed by a unique random alphanumeric password. With Docker Desktop or Docker Engine and the Compose plugin running, use:

```sh
docker compose up --build
```

Visit http://localhost:8080. Compose waits for PostgreSQL before starting the web service. Run `docker compose down` to stop the containers. The named database volume persists. Keep the same database password across restarts.

### Development without Docker

Install Node.js 24, a Java 21 JDK and Maven 3.9+. Run these from the repository root.

```sh
cd web
npm ci
npm test
npm run build
cd ..
mvn clean package
java -jar target/ledger-1.0.0.jar --server.address=127.0.0.1
```

The frontend build creates web/dist/index.html with all scripts, icons and styles inline. Maven bundles that file into the jar. For UI edits run `npm run dev` in web with the backend running. Vite forwards /api requests to the backend on port 8080. Set DB_URL to a PostgreSQL JDBC URL and supply DB_USER and DB_PASSWORD to use a separate database. Use an empty database reserved for this app.

## Using Cove

1. Add an income or expense. Select a transaction to edit or delete it. The month arrows change the view. Click the month name to return to today.
2. A monthly transaction repeats from the start date. Editing or deleting it affects the whole series. The 31st becomes the last day in shorter months. Full-month cash flow includes scheduled entries, including future ones. It is not your bank balance.
3. Set one monthly spending limit per category. The limit applies across months. Savings goals have a target date and manually updated progress. They do not transfer money.
4. For CSV import, open Transactions and choose Import CSV. Download the template or paste the example below. Expenses are negative and income is positive. The optional category defaults to Other. Use a decimal point without currency symbols or thousands separators.

```csv
Date,Description,Amount,Category
2026-12-04,"Market, downtown",-32.60,Food
2026-12-05,Pay,1250.00,Salary
```

The importer skips matching date, case-insensitive description, direction and amount. Two legitimate identical purchases on a single day can look like duplicates. Enter the second manually. Invalid rows block the batch. The first new row determines the selected month. Budget categories are Housing, Food, Transport, Shopping, Leisure, Health, Bills and Other.

## Engineering notes

- React and TypeScript render the UI. The browser computes reports from integer cents. The server validates the entries and stores them in relational tables. Cash flow equals income minus expenses. Retention equals net cash flow divided by positive income.
- Spring Security uses a session cookie, BCrypt password hashes and CSRF tokens. Owner identity comes from the session. Each update replaces one user's entries atomically after a revision check. This keeps imports simple but makes writes linear in ledger size. The cap is 5,000 entries per account.
- `npm test` in web runs six model tests. `mvn test` runs three Spring integration tests with H2. For the PostgreSQL suite set TEST_DB_URL, DB_USER and DB_PASSWORD to an isolated PostgreSQL test database. Tests create randomized test accounts. Never point tests at a live database.
- GitHub Actions is configured to test the web app and both database modes and build a Docker image on pushes and pull requests. Local test results do not establish that a remote workflow has run.

See [the walkthrough](docs/WALKTHROUGH.md) for the data flow, design tradeoffs and deployment steps.
