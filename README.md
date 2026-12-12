# WeekZer0

[Product tour](docs/TOUR.md) · [Set up your school](docs/PUBLISH.md) · [Event desk](docs/TICKETS.md) · [Contribute](CONTRIBUTING.md) · [MIT license](LICENSE)

A school event guide for a browser, iPhone or Android phone. Choose **Schools** to switch between a York University example, a college, a high school and a second university. All events and meeting points in these examples are fictional. York University and Lassonde have not issued or endorsed these sample schedules.

**Pilot branch.** The code includes the guide, phone apps, check-in desk and an optional ticket service. This version is awaiting automated and device testing. No live school issuer or Wallet account is connected.

## Pick a starting point

| I want to… | Start here |
| --- | --- |
| Organize orientation or an open house | **Schools → Set up your school → Start a blank edition**. Choose the school type, dates, theme, colours and approved images. Preview and save on this device. The website can export a school file. |
| Plan my day | Bookmark activities in **Schedule** and enter personal classes in **My plan**. Check for conflicts or room changes. **Got it** dismisses that version of a change. |
| Learn to make an app | **Guide → Create a project**. Enter a checklist and choose a palette. Save an HTML site and an Expo App.js starter on the web, or copy the source from a phone. Do not include private details. |
| Generate tickets | **Tickets → Event desk** or open a scheduled event and choose **Create tickets for this event**. Set the time, location and capacity. Choose a device desk or connect a school issuer first. |
| Receive a ticket | Open your invitation, or paste the pass under **My tickets**. Save it on a personal device. A connected issuer can offer Apple Wallet and Google Wallet. |
| Check students in | Open the correct desk and scan a ticket, enter its number or use a keyboard scanner. A duplicate shows the time of the first admission. |

## Choose how many devices control the door

| Setup | What it supports | Limits |
| --- | --- | --- |
| Device desk | One offline organizer can generate and admit individual QR tickets. Share private passes and keep the original device available. | Up to 2,000 records per event. Storage loss deletes the desk. No shared door count or provider signing. |
| Connected SQLite issuer | Public registration link, optional Wallet, multiple online check-in desks and one server. | Up to 2,000 records per event. Shared desks need connectivity. |
| Connected PostgreSQL issuer | Same interface across multiple issuer processes with a shared transactional database. | Configuration allows up to 50,000 records per event. Real throughput remains unmeasured. |

These limits refer to the event form and data model. They provide no estimate of how many people can join at once. The website, local ticket holder and single-device desk can operate independently of the issuer. When a shared desk loses connectivity, it must reconnect before admitting a ticket.

## Run later

For the local web guide, use Node.js 22 or newer. When ready, run `npm run build` and then `npm start` from this folder. The server listens at `http://127.0.0.1:4173`. Use a secure origin for camera access and offline web installation. The website embeds its QR libraries locally. No package installation is required for the static site.

For a public edition, replace the sample with a reviewed school file and turn off the demo flag. A live build excludes the sample directory from the generated list. Serve only `dist/`. The source folder, credentials, database and issuer are private. The release workflows are manual. A separate branch is reserved for hosted tests. Publishing this pilot branch does not start them.

For the phone apps, use the [native guide](docs/MOBILE.md). For shared registration add a dedicated Node.js 24+ issuer and configure [the server](issuer/SERVER.md) and [Wallet](issuer/WALLETS.md). The shared issuer has its own dependencies under `issuer/`. The two public URLs in `public/service.js` start empty. Keep all signing material and staff credentials off the site.

## Project references

- [Ticketing and check-in](docs/TICKETS.md)
- [Hosting, load distribution and limits](ops/DEPLOYMENT.md)
- [Product comparison and free tools](docs/COMPARISON.md)
- [School edition instructions](docs/PUBLISH.md)
- [Future accessibility checks](docs/ACCESSIBILITY-PLAN.md) and [future device handoff](docs/HANDOFF.md)
- [MIT licence](LICENSE) and [third-party notices](public/vendor/NOTICE.txt)

## Remote testing

[GitHub-hosted test plan and capacity criteria](docs/REMOTE-TESTS.md) covers the website, phone apps, signing and ticket service. Treat a specific successful run and its concurrency report as evidence. The source alone establishes no measured capacity.
