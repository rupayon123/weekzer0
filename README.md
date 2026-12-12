# RallyRibbon

**Plan an event. Share the invitation. Run the door.**

[Northern prom concept](public/northern.html) · [Invitation studio](docs/Studio.html) · [Product tour](docs/TOUR.md) · [Event desk](docs/TICKETS.md) · [Contribute](CONTRIBUTING.md) · [MIT license](LICENSE)

![Fictional Midnight Bloom prom invitation for Juniper High School](docs/Prom.svg)

RallyRibbon is an open-source event guide for the web, iPhone and Android. The pilot opens on **Midnight Bloom**, a fictional prom. Create a prom, graduation, wedding, party, meetup, fundraiser, sports or community event. Choose **Custom** to start with your own title and activities. Any occasion can use the **Vogue** rose cover or another palette, a photo and a logo. Choose **Guides** for York University, a college, a high school and more. The York and Lassonde samples have no institutional affiliation or endorsement.

**Pilot status** — See [hosted checks](https://github.com/rupayon123/weekzer0/actions/workflows/remote-tests.yml) for results by commit. The phone guides and organizer tools are prototypes. Load results are for isolated, synthetic traffic. No live issuer or Wallet account is connected.

## Make it yours

Open the [portable studio](docs/Studio.html) in a browser. Choose an occasion and theme, edit the details and enter an activity per line to build your own schedule. Use **Share details** or **Copy details** to share the text and times. **Save invitation** produces a standalone HTML invitation. **Save guide file** includes the schedule and checklist. Logo and cover processing stays in the browser. Use only public event information and approved artwork. Save before you close the tab.

Developers can refresh the portable file with `node scripts/studio.mjs` after editing the source. Hosted checks verify that both versions match.

## Northern prom sample

Open **Guides → Vogue → Open guide** to try Northern Secondary School’s independent Toronto example. The [phone preview](public/northern.html) can also be saved as a self-contained file. It includes a proposed schedule, a print-ready cover, a checklist and a simulated duplicate check. It never issues a real ticket. Neither the school nor the magazine endorses it. [Northern’s community calendar](https://docs.google.com/document/d/1TjqfrEakEx0hqi9JsBhPQ-mvxR_oHg3SCbLod-hVuDI/edit) lists prom for Thursday, June 10, 2027. Only the date is taken from that calendar. The theme is a design brief and the times and activities are examples. Check the school’s announcements for updates.

## Start with an invitation

Download [Studio.html](docs/Studio.html) using GitHub’s **Download raw file** control and open the file in your browser. Everything in the portable designer stays on your device. Use public event details only. Choose a palette, change the hours and check the suggested running order. Save an invitation page, print it to PDF or download a guide file for the full app. A printed invitation carries no admission code.

## In the app

| I want to… | Start here |
| --- | --- |
| Plan prom | **Plan an event → Prom → Edit full guide**. Review the proposed schedule and pickup instructions, then **Preview edition → Save to this device**. Choose **Set up admission** on Home for one ticket covering the evening. |
| Host a one-day gathering | **Plan an event**. Pick the closest starting point and change the event name, host, venue, date, time zone, message and colours. Use the full editor for artwork and individual activities. |
| Organize orientation or a festival | **Guides → Open guide editor → Start a blank guide**. Use separate activities across one or more days. Upload approved art, add a checklist and export your guide. |
| Open someone’s guide | **Guides → Open a guide file**. Choose the organizer’s reviewed JSON file. Each guide keeps its own schedule and bookmarks. |
| Plan my day | Save activities in **Schedule**, add your own in **My plan** and look for conflicts or venue changes. |
| Learn to make an app | **Guide → Create a project**. Save a checklist website and an Expo starter on the web or copy the code from a phone. |
| Run the door | **Tickets → Event desk**. Issue a separate pass per guest. Scan the QR or enter its number. A duplicate should show the first admission time. |

### Booking and privacy

Anyone with a public registration link can request a ticket. For an invitation-only school dance, keep distribution with the organizer, issue each pass privately and check eligibility separately. The desk confirms possession of a ticket. A guest list, plus-one approval, payment processing and identity verification are outside this version. See [prom setup](docs/TOUR.md) and [ticketing limits](docs/TICKETS.md).

## Choose how many devices control the door

| Setup | What it supports | Limits |
| --- | --- | --- |
| Device desk | One offline organizer can generate and admit individual QR tickets. Share private passes and keep the original device available. | Up to 2,000 records per event. Storage loss deletes the desk. No shared door count or provider signing. |
| Connected SQLite issuer | Public registration link, optional Wallet, multiple online check-in desks and one server. | Up to 2,000 records per event. Shared desks need connectivity. |
| Connected PostgreSQL issuer | Same interface across multiple issuer processes with a shared transactional database. | Configuration allows up to 50,000 records per event. Real throughput remains unmeasured. |

These limits refer to the event form and data model. They provide no estimate of how many people can join at once. The website, local ticket holder and single-device desk can operate independently of the issuer. When a shared desk loses connectivity, it must reconnect before admitting a ticket.

## Run later

For the local web guide, use Node.js 22 or newer. When ready, run `npm run build` and then `npm start` from this folder. The server listens at `http://127.0.0.1:4173`. Use a secure origin for camera access and offline web installation. The website embeds its QR libraries locally. No package installation is required for the static site.

For a public edition, replace the sample with a reviewed guide file and turn off the demo flag. A live build excludes the sample directory from the generated list. Serve only `dist/`. The source folder, credentials, database and issuer are private. The release workflows are manual. A separate branch is reserved for hosted tests. Publishing this pilot branch does not start them.

For the phone apps, use the [native guide](docs/MOBILE.md). For shared registration add a dedicated Node.js 24+ issuer and configure [the server](issuer/SERVER.md) and [Wallet](issuer/WALLETS.md). The shared issuer has its own dependencies under `issuer/`. The two public URLs in `public/service.js` start empty. Keep all signing material and staff credentials off the site.

## Project references

- [Ticketing and check-in](docs/TICKETS.md)
- [Hosting, load distribution and limits](ops/DEPLOYMENT.md)
- [Product comparison and free tools](docs/COMPARISON.md)
- [Host a custom guide](docs/PUBLISH.md)
- [Future accessibility checks](docs/ACCESSIBILITY-PLAN.md) and [future device handoff](docs/HANDOFF.md)
- [MIT licence](LICENSE) and [third-party notices](public/vendor/NOTICE.txt)

## Remote testing

[GitHub-hosted test plan and capacity criteria](docs/REMOTE-TESTS.md) covers the website, phone apps, signing and ticket service. Treat a specific successful run and its concurrency report as evidence. The source alone establishes no measured capacity.

## Compatibility

The repository name, pilot branch, app IDs, database and browser storage keys, `WZ1` QR format and `WZ_*` configuration keys stay compatible with the WeekZer0 pilot. The `school` field means the public host or group name. Keep existing guide IDs and event IDs when distributing revisions.
