# Remote checks for RallyRibbon

The local source includes [the Actions workflow](../.github/workflows/remote-tests.yml). Preparing this file does not start a run. GitHub requires the source and workflow on the remote repository. In a public repository a push to `ci/weekzer0-remote` triggers the full suite. The manual trigger becomes available when the workflow is on the default branch. The pilot branch and pull requests do not trigger the suite. These checks have read-only repository access. They never deploy, submit to app stores, use school signing keys or contact a live registration service.

The workflow uses standard Linux and macOS runners and skips private repositories to avoid consuming paid minutes. No custom cache, uploaded build artifacts or self-hosted Mac runner is required. [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) explains the scope of the public-repository allowance.

## Evidence to read on GitHub

| Job | Required evidence |
| --- | --- |
| Website | Passing schedule and data tests. Chromium opens the prom sample, checks the admission hours and studio export, switches to the York guide and restarts offline. A local HTTPS bridge exercises the issuer, printed and decoded QR values, capacity, different staff roles and duplicate entry. |
| Ticket integrity | Two SQLite issuer processes compete for the last place and scan the same ticket. Synthetic key pairs verify Google JWT and Apple CMS signatures. No provider account is contacted. |
| Concurrency | Separate PostgreSQL contract tests, then two issuer processes and one fresh database. Check the job summary, every WZ_METRIC record and the final WZ_LEDGER line. |
| Android | Debug build, unit and instrumented tests, app launch and visible navigation in the emulator. |
| iPhone | Unsigned Simulator build and launch, app process alive, rendered guide navigation recognized using on-runner Vision. |

## Definition of a passing crowd run

The load generator talks only to the job's own loopback stack. Each synthetic user owns a distinct HTTP keep-alive connection to [HAProxy](https://www.haproxy.org/). Each full wave begins with 3,000 established clients and requires 3,000 overlapping sent requests awaiting a reply. Read the actual peak from the report. Requests in the proxy queue count toward user latency. No automatic retries hide a timeout or bad result.

1. Release 3,000 event reads, then 3,000 individual claims against the same event and 3,000 ticket lookups.
2. Replay 100 existing request IDs and reject 100 extra claims with the expected capacity conflict.
3. Release 3,000 first scans and repeat 100 of them. The first admission time must stay unchanged.
4. Require each issuer to report exactly 3,000 issued and 3,000 admitted and confirm 3,000 distinct tickets. Confirm both backends served requests.
5. Fail on a wrong response, mismatched count, dropped connection, a 95th percentile over 10 seconds, a 99th percentile over 12 seconds or a maximum at or above the app's 15-second deadline. Times start when the wave is released.

These are acceptance targets. The job measures warmed API traffic on one hosted machine, including PostgreSQL and the proxy. It cannot establish real school Wi-Fi performance, cold page downloads, sustained traffic, hardware scanner reliability or acceptance by Apple and Google. Confirm those separately before a live event.

## Replicating the service profile

The benchmark uses [queue.cfg](../ops/queue.cfg) and [crowd.env.example](../ops/crowd.env.example). The two processes on ports 4180 and 4181 share one PostgreSQL ledger. The proxy accepts connections on loopback port 4190, limits each issuer to 32 active requests and bounds queue time. The profile raises burst allowances for these isolated waves. The default unmodified settings have different limits.

For a school deployment that adopts this profile, route the public TLS proxy's API paths to the queue on 4190 instead of sending directly to the two existing upstreams. Set equivalent request budgets only after reviewing edge abuse controls and database capacity. Place the stats socket in a service-owned runtime directory, avoid credential logging, and keep issuer listeners private. Production traffic should use a separate deployment with its own database, edge protection and issuer credentials. Never point the CI traffic generator at a public endpoint.
