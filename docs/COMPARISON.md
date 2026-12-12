# What RallyRibbon adds for schools

Research reviewed December 12, 2026. These comparisons describe published features and the current local source. No comparative performance trials or usability studies have run.

| Existing option | Useful precedent | RallyRibbon decision |
| --- | --- | --- |
| [Luma check-in](https://help.luma.com/p/check-in), [Wallet](https://help.luma.com/p/mobile-wallet-passes) and [hardware readers](https://help.luma.com/p/hardware-scanners) | QR entry, Apple and Google passes, staff roles and express scanning are already established. | Link entry to the student's own school schedule. Warn about conflicts when opening the invitation, keep the QR on the phone and show room changes in the plan. |
| [Eventbrite Organizer](https://www.eventbrite.com/features/check-in-app/) | Organizers can scan and manage attendee check-in from mobile devices. | Let clubs issue individual passes on a single device, while larger school events use a shared desk. The small-event route requires no attendee account. |
| [pretixSCAN](https://docs.pretix.eu/guides/pretixscan/android/) | Offline order synchronization is an established feature for organizers who need disconnected scanners. | Keep offline admission to one authority. A shared desk requires an online confirmation, which avoids independent offline approvals of the same ticket. Consider pretix when multi-device offline sync is essential. |
| [Hi.Events](https://github.com/HiEventsDev/Hi.Events) | A self-hosted event and ticketing platform with broader event management. | Keep RallyRibbon centered on class timetables, school setup, accessibility notes, personal choices and student project creation. |

For a school deciding between these options, the clearest reason to choose RallyRibbon is that a student can keep a timetable, discover a conflict before registering, bring a ticket and find a changed room in one guide. For an event that requires a named guest list, paid checkout, mature support or proven throughput, assess an established service before committing.

## Free and open-source building blocks

| Tool | Role and adoption |
| --- | --- |
| [Capacitor](https://github.com/ionic-team/capacitor) | Existing common app shell for iOS and Android. |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) and [jsQR](https://github.com/cozmo/jsQR) | Local QR creation and decoding. Included with licences. The camera reader sends a single frame at a time to a worker when supported. |
| [passkit-generator](https://github.com/alexandercerutti/passkit-generator) | Apple signature and pass construction on the server. Apple account requirements still apply. |
| [node-postgres](https://github.com/brianc/node-postgres) and [PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html) | Optional shared ledger, a bounded connection pool and database transactions across gate devices. |
| [Caddy](https://github.com/caddyserver/caddy) | Example HTTPS and reverse-proxy configuration for static traffic and two issuer processes. |
| [PgBouncer](https://github.com/pgbouncer/pgbouncer) | Optional later addition if replicas exhaust the database connection budget. Confirm connection settings and transaction pooling compatibility first. |
| [Valkey](https://github.com/valkey-io/valkey) | Optional shared rate counters across hosts if needed. It has no role in ticket validity. No cache service is required for this edition. |
| [Grafana k6](https://github.com/grafana/k6) | Future synthetic peak and recovery measurements on an isolated staging host. No traffic generated. |

Software licensing and running costs are separate. Servers, domains, managed databases, email, developer accounts and app distribution can incur charges. No service was provisioned or paid for. See the official [Apple signing steps](https://developer.apple.com/documentation/walletpasses/building-a-pass) and [Google Wallet event ticket guide](https://developers.google.com/wallet/tickets/events/web).

## What thousands of attendees mean

A registration count alone cannot establish load tolerance. As a planning example, 10,000 claims in five minutes average about 33 claims per second. A tenfold burst would be about 333 per second before including invitation reads, Wallet signatures and retries. Fifteen doors admitting one person every three seconds average five scans per second. The two workloads need separate measurements.

Cache the static guide at the school’s web host. The browser's service worker handles repeat views. Send only transactional actions to the issuer. Bound Wallet work independently of admissions. Use shared PostgreSQL when adding issuer processes. Transactions for the same event still contend for its row, so two processes do not guarantee twice the capacity.

Before a large launch, use synthetic events on a separate host. Record response time percentiles, refused claims, signing queue time, database wait time and admission accuracy. Include same-seat retries, capacity races, leaked duplicate tickets, a lost response, disconnected gates and a failed issuer process. Reject the rollout if admission or capacity counts disagree or a duplicated code gains a second admission. Rehearse with the school’s actual network and devices. No production capacity claim follows from these planning examples.
