# RallyRibbon ticket issuer

The issuer serves event status, ticket claims, Wallet passes, and check-in. Run it with Node.js 24 or later, separately from the static student site. Use SQLite for a single local issuer or PostgreSQL for multiple issuer processes and events with more than 2,000 tickets.

## Configuration

When ready, install the issuer dependencies separately using `npm install --prefix issuer`. Start the issuer with `node issuer/server.mjs` from the project root after supplying the issuer package dependencies and environment.

| Variable | Value |
| --- | --- |
| `WZ_ORIGIN` | Exact HTTPS origin of the student site, such as `https://guide.example.edu`. Supply only the origin. |
| `WZ_API_ORIGIN` | Exact public HTTPS origin of the issuer, such as `https://tickets.example.edu`. Apple download links use this origin. |
| `WZ_DATABASE` | SQLite mode only. Absolute path to a SQLite database in a private, writable directory outside the project and web roots. The parent directory must already exist. |
| `WZ_POSTGRES_URL` | Optional PostgreSQL connection string. Setting this selects PostgreSQL and its pooled driver. Keep the URL in the issuer process environment. |
| `WZ_PG_POOL_SIZE` | PostgreSQL connections per issuer process. Defaults to 8. |
| `WZ_ADMIN_TOKEN` | Private, cryptographically random bearer token of at least 32 characters. Allows event creation, listing, and check-in. |
| `WZ_GATE_TOKEN` | Optional separate random token of at least 32 characters for listing and check-in. Give it to the check-in desk. |
| `WZ_PORT` | Loopback port. Defaults to 4180. Give each replica a distinct value. |
| `WZ_MAX_IN_FLIGHT` | Concurrent requests per process before the issuer returns HTTP 503 with `Retry-After`. Defaults to 256 with PostgreSQL and 128 with SQLite. |

Keep bearer tokens and Wallet signing configuration out of shipped clients and public config. Each issuer and database has one administrative boundary. Use independent deployments and databases for schools that need separate staff access.

Wallet providers can be enabled independently with the environment configuration in `wallets.mjs`. Signing is delegated to the bounded worker pool in `signing.mjs`. When the signing pool is busy, the issuer returns HTTP 503 with `Retry-After`. An Apple link can be retried while it is valid because a busy signer leaves its download token available.

## Shared storage and upgrades

PostgreSQL stores claims, check-ins, request IDs, counters, and Apple download grants in the `weekzer0_issuer` schema. Configure replicas with the same database, exact public origins, staff tokens, and Wallet configuration. All replicas can handle requests for the same event. A row lock on that event serializes capacity and check-in changes. Per-request status reads use stored counters. Size the sum of all replica pool limits within the database connection budget.

Use a dedicated PostgreSQL database or a tightly scoped role. Initial startup needs permission to create the schema and its tables. The schema version and an advisory transaction lock serialize database setup across issuer replicas. Switching database modes selects a different data store. The issuer does not copy historical SQLite data into PostgreSQL.

For an existing SQLite issuer, stop the old issuer and take a consistent backup that includes committed WAL data before starting the new code. Its one-time transaction adds and backfills counters from existing tickets, records the schema version, and preserves event IDs, ticket codes, check-ins, and valid Apple grants. Legacy rows have no request ID. Use the upgraded issuer for all writes after migration so counters stay accurate.

## HTTPS and request budgets

Put an open-source HTTPS proxy such as Caddy or Nginx in front of the loopback listeners. Forward `/api/`, including OPTIONS and Apple Wallet GET requests. Preserve the `Origin` and `Authorization` headers, buffer request bodies, and enforce the issuer's 8,192-byte JSON limit at the proxy. Use request balancing for PostgreSQL replicas. Requests can move between replicas without losing claim retries, check-in state, or Apple download grants.

Keep API responses out of shared caches. Disable access logs for ticket and Wallet routes or log only sanitized route names and statuses. Exclude authorization headers, download URLs, and request and response bodies. The issuer accepts browser requests from `WZ_ORIGIN`, `capacitor://localhost`, and `https://localhost`.

Set edge limits per client and route, particularly for claims, wallets, downloads, and failed authentication. The application uses per-process token buckets as a backstop with a short burst allowance. Tune each with `WZ_RATE_<ACTION>_PER_MINUTE`. Supported actions are `UNAUTHORIZED`, `CREATE`, `LIST`, `EVENT`, `CLAIM`, `LOOKUP`, `WALLET`, `DOWNLOAD`, and `CHECKIN`. Excess requests return HTTP 429 with `Retry-After`. An anonymous claim still consumes a spot, so edge limits help protect capacity without collecting student identity.

## API

Send JSON objects as POST requests with `Content-Type: application/json`. Create and claim return HTTP 201, including successful retries. Other successful POST requests return 200. API errors use `{error: string}`.

| Path | Request | Result |
| --- | --- | --- |
| `/api/event` | `{id}` | `{event, issued, checked}` |
| `/api/claim` | `{id, requestId}` | `{event, code, checkedAt: null, apple, google}` |
| `/api/lookup` | `{code}` | `{event, code, checkedAt, apple, google}` |
| `/api/wallet` | `{code, platform}` | `{url}`, with `platform` set to `apple` or `google` |
| `/api/create` | Event fields except `id`, plus `requestId` | `{event, issued: 0, checked: 0}` |
| `/api/list` | `{}` | `{events: [{event, issued, checked}]}` |
| `/api/checkin` | `{id, code}` | `{event, checkedAt, already, issued, checked}` |

Create requires `Authorization: Bearer <WZ_ADMIN_TOKEN>`. List and check-in also accept the configured gate token. Event records contain `id`, `school`, `title`, `date`, `start`, `end`, `timeZone`, `location`, and `capacity`. Use a YYYY-MM-DD date, same-day HH:mm local times, and an IANA time zone. Capacity is a positive integer with a maximum of 2,000 on SQLite or 50,000 on PostgreSQL.

Generate one random, 32-character lowercase hexadecimal `requestId` per new create or claim and reuse it when retrying that request. A matching create returns the original event. A matching claim returns the same ticket even after the event fills. Changing the event details for a create key or changing the event ID for a claim key returns HTTP 409. A full event also returns 409.

Server-issued event IDs and ticket codes are 32-character lowercase hexadecimal strings. QR and Wallet barcodes use `WZ1:` followed by the code. API requests use the code by itself. The ticket code is a bearer credential. The issuer collects no attendee names or student details.

Check-in can be repeated and returns the original UTC timestamp with `already: true` for duplicates. A ticket that belongs to another event returns 409. Apple download tokens expire after two minutes and allow one successful GET, served as `application/vnd.apple.pkpass`. Google Wallet uses a signed save URL.

The staff list response includes `role`, `canCreate` and `maxCapacity` so a gate operator sees only relevant controls. The issuer independently authorizes every action.
