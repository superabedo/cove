# Architecture and deployment

## Saving a transaction

1. **web/src/main.tsx** — App chooses demo or server mode. Dashboard opens the editor. Its submit function reads the form, calls cents and builds an Entry. The ID is generated with crypto.randomUUID. A new entry is combined with the previous list.
2. **web/src/model.ts** — cents splits "45.20" into 45 dollars and 20 cents, producing 4520. Negative expenses in a CSV become positive cents with kind expense. Entries have a date without a timezone to avoid moving a purchase to a different day.
3. **web/src/api.ts** — save sends the complete list plus the last revision in a PUT request. In demo mode the list goes to browser storage. No registration or server login happens in the standalone file.
4. **src/main/java/app/Cove.java** — LedgerApi validates each entry, checks the signed-in user's revision, replaces only their rows and returns the next revision. Spring rolls the transaction back if any database operation fails. If a second tab saved first, the update affects zero rows and the stale request gets HTTP 409. Reload and reapply the edit.
5. **src/main/resources/schema.sql** — members has a unique email and revision. entries uses the combination of owner and entry ID as its primary key. The database enforces positive amounts and bounded savings.
6. **web/src/charts.tsx** — React rerenders with the saved data. Trend computes six monthly summaries. Breakdown groups expenses by category. Hover or focus a chart item to inspect its value.

## API map

| Request | Purpose |
| --- | --- |
| GET /api/session | Get current email or an empty string and a CSRF token |
| POST /api/register | Create an account with email and password as JSON |
| POST /api/login | Submit username and password as form data, then refresh the token |
| GET /api/ledger | Fetch the caller's entries and revision |
| PUT /api/ledger | Validate and replace that caller's ledger atomically |
| POST /api/logout | Invalidate the current session |

The browser includes its session cookie on same-origin calls. The client sends the token as X-CSRF-TOKEN on writes. A CSRF token helps prevent another site from submitting changes through a signed-in browser. It does not prove ownership of a row. Server queries scope all ledger operations to the authenticated principal.

## Design tradeoffs

**Why a full snapshot?** For a small portfolio app, a batch can validate and commit in one transaction. The downside is that changing one expense rewrites every row for the user. At larger scale, use paginated reads, per-entry mutations, rollups and a separate batch import endpoint.

**What happens on January 31?** The occurrence date is computed independently from the original date each month. February clamps to 28 or 29 and March returns to 31. No duplicate monthly rows are stored.

**Where could it fail?** Browser storage is local, identical legitimate CSV purchases can be skipped, and deleting a series affects history. Budget limits are global across months. A production service would need stronger account lifecycle controls, monitoring, backups, request limits and a security review.

## Hosting checklist

1. Publish the repository contents to a Git repository. Keep credentials, local data, bank files and the runnable release outside the repository.
2. Configure a private managed PostgreSQL database and a container service that builds the Dockerfile at the repository root. Set DB_URL to the host's JDBC URL with the provider's TLS settings, DB_USER, DB_PASSWORD and SECURE_COOKIE=true via the host's secret settings. The app reads PORT, defaulting to 8080.
3. Serve over HTTPS. Verify the home page, registration, sign-in, persistent saves after a restart, and account isolation with two fictional accounts. Keep the server private until you add controls for registration abuse, login throttling, recovery and monitoring.
4. For a public portfolio, the simpler option is to host just the fictional demo on a static site. From web, run npm run build -- --mode demo and publish dist/index.html as a static page. Run npm run build again before packaging the full application.
