# Self-host RallyRibbon with Caddy

[The Caddy example](Caddyfile.example) uses open-source Caddy and PostgreSQL. The guide and ticket issuer use separate HTTPS hostnames, such as `guide.example.edu` and `tickets.example.edu`. The two issuer processes run on the same host as Caddy and listen on loopback ports `4180` and `4181`.

## Guide and issuer configuration

- Set `WZ_GUIDE_HOST` and `WZ_ISSUER_HOST` in Caddy's environment to the deployment hostnames. Point `WZ_STATIC_ROOT` to the built guide's `dist` directory. Serve only that directory. Keep databases, source, environment files, and signing keys outside the web root.
- Set `apiOrigin` in `public/service.js` to the exact public HTTPS issuer origin before preparing the web or native guide. Set `guideURL` to the public guide URL so links can return to it. Configure both Node.js 24+ issuer processes with the same `WZ_ORIGIN` for the guide and `WZ_API_ORIGIN` for the issuer. Use distinct `WZ_PORT` values and leave those listeners on loopback.
- Set the same `WZ_POSTGRES_URL` on both issuers and keep it private. Both replicas must share the same PostgreSQL database so event capacity, ticket claims, check-ins, idempotency, and Apple download grants are consistent. Keep SQLite for a single issuer. Use the same private administrator token and Wallet provider configuration for both replicas.
- Keep origin and authorization headers available to the issuer. Forward `/api/` and `OPTIONS` without rewriting the path. Manage cross-origin rules in the issuer so preflight and actual calls use the same policy.

## Caching, retries, and logs

- Publish the complete `dist` tree together so the service worker can cache a consistent release. Revalidate the worker, HTML, manifest, campus data, and unversioned code. The example allows five minutes of caching for artwork. Reserve long immutable caching for URLs that change whenever their content changes.
- Keep every `/api/` response uncached, including errors, Apple `.pkpass` files, and JSON containing Wallet URLs. Apply the same policy at any CDN or reverse proxy in front of Caddy. The guide's service worker is for built guide files.
- Leave proxy retries disabled. A timeout may follow a committed mutation. Claim and create retries belong in the client and must reuse the original `requestId` and request fields. Generating a new key starts a new operation. Apple pass downloads are single-use, so request a fresh link if a download was consumed or expired.
- The example omits access logs and discards Caddy's runtime logs because proxy errors can contain token-bearing request paths. Use sanitized counters or structured telemetry that excludes request URLs, authorization headers, request and response bodies, and database connection strings. Keep that exclusion in any upstream proxy or log collector too.

## Database, edge limits, and signing

- Set a connection budget for all issuer processes and reserve connections for migrations, backups, and operations. Divide the remaining budget across replicas and size each process's pool to fit. Adding replicas also adds pools. Keep database transactions short and release connections before submitting Wallet work to the signing queue.
- Apply per-client limits at a trusted edge in addition to the issuer's action limits. The stock Caddy example leaves per-client enforcement to an edge with that capability. Use separate budgets for public claims, Wallet requests, and staff actions. A school Wi-Fi network may put many students behind one IP, so allow for shared-address bursts and avoid relying on IP alone for a whole school's allowance. For staff, pair network limits with authenticated identity where the edge supports it. Derive IPs from the direct connection or a configured trusted proxy chain and honor `Retry-After` when throttling.
- Keep Apple and Google signing in bounded worker pools. Budget workers and queued work across both replicas, and allow signing to slow down or report overload independently of basic ticket operations. Keep provider keys readable only by the issuer service account. On a dedicated host, use process resource limits and reserve capacity for Caddy and PostgreSQL so signing work cannot consume the entire host.
