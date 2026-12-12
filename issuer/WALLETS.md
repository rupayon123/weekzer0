# Event passes for Apple Wallet and Google Wallet

The separate RallyRibbon issuer signs optional event passes in Node.js 24 or newer. It uses the event’s school, title, venue and time. Both passes contain the same opaque ticket QR payload as the browser ticket, in the form `WZ1:<code>`. Passes contain no attendee names or student details. Anyone with the code can present it, so attendees should keep the ticket, pass and Google Save link private.

The core ticket and check-in flow can run independently of Wallet setup. Configure either provider on the issuer when your school has the required account. Store signing material outside the repository and outside the public site. Set these values in the issuer’s process environment through your host’s secret configuration.

## Public origin

Set `WZ_ORIGIN` to the exact public HTTPS origin that presents the ticket, such as `https://orientation.example.edu`. Use the origin alone, with no path or trailing slash. The origin is copied into Google’s signed Save claims.

## Apple Wallet

1. In your school’s Apple developer account, register a Pass Type ID and issue a matching Pass Type ID certificate. Export the matching certificate and private key as PEM files.
2. Obtain the Apple Worldwide Developer Relations intermediate certificate that issued the Pass Type ID certificate, in PEM format.
3. Set the following issuer values.

| Environment variable | Value |
| --- | --- |
| `WZ_APPLE_PASS_TYPE_ID` | The registered identifier beginning with `pass.` |
| `WZ_APPLE_TEAM_ID` | The ten-character team identifier on the certificate |
| `WZ_APPLE_WWDR_FILE` | Path to the WWDR intermediate PEM certificate |
| `WZ_APPLE_SIGNER_CERT_FILE` | Path to the Pass Type ID PEM certificate |
| `WZ_APPLE_SIGNER_KEY_FILE` | Path to its PEM private key |
| `WZ_APPLE_SIGNER_KEY_PASSPHRASE` | Optional passphrase for an encrypted PEM key |
| `WZ_APPLE_ICON_FILE` | Optional path to an approved school PNG icon. The bundled RallyRibbon icon is the default. |

The issuer uses `passkit-generator` to return a signed `.pkpass` file. Serve it with the `application/vnd.apple.pkpass` media type. Apple account eligibility and certificate availability apply even when distributing through a website.

## Google Wallet

1. Create a Google Wallet issuer in the school’s account. Add the signing service account to that issuer with permission to manage passes.
2. Give the RallyRibbon issuer access to the service-account JSON containing the RSA signing key.
3. Set the following issuer values.

| Environment variable | Value |
| --- | --- |
| `WZ_GOOGLE_ISSUER_ID` | The numeric Google Wallet issuer ID |
| `WZ_GOOGLE_SERVICE_ACCOUNT_FILE` | Path to the private service-account JSON |

The issuer signs a Google Save token locally. The token carries an event ticket class keyed to the event and a ticket object keyed to the ticket. Google processes both when the attendee opens the Save link. Google controls demo-mode access, class review and public issuance. An account still in demo mode can use Google-authorized test accounts.

## Event time and availability

Both pass formats use the event’s IANA time zone and include the UTC offset for the start and end. The issuer uses the first occurrence of an ambiguous time when clocks fall back and rejects a time skipped when clocks spring forward. Events start and end on the same local date.

An option becomes available when its issuer configuration is present and the required files are readable. Provider accounts determine whether the credentials and generated passes are accepted. Missing configuration disables that option. The issuer signs locally and makes no outbound calls to either provider.

## Signing limits

Each Node issuer process starts signing workers on demand and reuses them for Apple and Google passes. The workers receive the Wallet configuration and the public origin. Ticket claims and check-in use the issuer’s database flow.

| Environment variable | Default | Range | Purpose |
| --- | ---: | ---: | --- |
| `WZ_SIGNING_WORKERS` | 1 | 1–8 | Maximum simultaneous signing workers per issuer process |
| `WZ_SIGNING_QUEUE` | 16 | 0–128 | Maximum requests waiting for a worker per process |
| `WZ_SIGNING_TIMEOUT_MS` | 10000 | 1000–60000 | Maximum milliseconds a request can spend waiting and signing |

A full queue or expired deadline returns `SIGNING_BUSY` for the issuer to map to HTTP 503. Retry Wallet creation using the existing ticket. If an Apple download URL has already been redeemed, request a fresh URL for that ticket. A worker that exceeds its deadline is retired before a replacement starts.

These limits apply separately to each issuer replica, so account for the combined worker and queue settings when placing replicas on one host. Node’s built-in worker threads require no separate signing service.
