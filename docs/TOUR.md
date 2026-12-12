# A first week with WeekZer0

**Pilot goal** — A student can find a room change, build a conflict-aware plan and carry an entry ticket without sharing a name or email. A school can create its own edition and admit an attendee once, even if two desks scan the same ticket.

[Download the illustrated walkthrough](https://raw.githubusercontent.com/rupayon123/weekzer0/pilot/weekzer0-school-guide/docs/Tour.html) and open it in a browser. The walkthrough is static. Its screens illustrate the source and use fictional examples.

## What to try when the pilot is ready

| Start here | Do this | Expected result |
| --- | --- | --- |
| Home | Look for the tour at York. Select **Got it**. | The move from South lawn to Atlas Hall lobby stays in event details after the notice closes. |
| Schedule | Save the tour and First week for commuters. | **My plan** shows where the activities overlap. |
| My plan | Add a class. Reopen the guide after the first online visit. | Personal items stay on that device. An offline copy shows the last downloaded schedule. |
| Schools | Switch to Maple Heights High School, then back to York. | Each school has its own bookmarks and personal timetable. |
| School setup | Choose a blank edition and enter a school, dates, colours, theme and logo. | Preview the edition, save it locally or export your school file in the browser. |
| Tickets | Create a one-place device event and issue a ticket. | The original device accepts the first scan. A repeat should show the original admission time. |
| Guide | Choose **Create a project** and enter a short checklist. | Download a small website and an Expo app starter on the web. |

A device desk works on one device. Shared doors need a connected issuer. Apple and Google signing require school credentials. [See operational limits](TICKETS.md).

## Release criteria

Before calling this pilot ready, the website, offline guide, two phone targets, issuer permissions, race conditions and synthetic pass signatures must pass the [remote checks](REMOTE-TESTS.md). Each full load wave must show 3,000 open clients and 3,000 overlapping requests with no unexpected errors. The final ledger must have exactly 3,000 distinct admissions. A failed or unexecuted run establishes no capacity.

Physical-device camera behaviour, provider acceptance and the actual school network still need separate rehearsal.
