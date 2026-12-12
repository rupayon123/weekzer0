# A first event with RallyRibbon

![Sample prom invitation](Prom.svg)

## Make an event your own

Choose **Use this theme for my event** from the Northern cover, or start in [the studio](Studio.html#vogue). The Vogue rose design works across all nine occasions. Try **Custom**, enter a club or school name, change the venue and add one activity per line. Up to 24 activities fit in a single day, with at least five minutes each. You can also use a logo or cover photo. The images stay in your browser until you share a file. Share or copy the schedule as text, or save the invitation or guide. Each new file starts with the sample label enabled.

## Start with prom

1. In the [standalone studio](Studio.html), choose **Download raw file** on GitHub and open the HTML file. In the full app choose **Plan an event → Prom**.
2. Replace the fictional details with the approved public event name, host, date, time zone, venue and hours. Events in the studio finish on the same calendar day. Confirm the exact pickup point with the host. The studio proposes times for arrival, dinner, the group photo, dancing and pickup.
3. Choose a palette. The sample label starts on. Remove it only after replacing the examples. **Save invitation** creates a page with the invitation alone. **Print invitation** can make a PDF. No one is admitted by showing this invitation.
4. **Save guide file** downloads `campus.json`. Import it via **Guides → Open a guide file**. In the full app, **Edit full guide** also lets you edit individual activities, add an approved cover, write the guest policy and update the checklist. Preview and save the guide on your device. Keep the file for later revisions.
5. From the saved guide’s Home choose **Set up admission**. The event desk takes the event name, venue, first start time and last finish time from that guide. Confirm the capacity before creating a desk. A single QR covers the evening. No pass is issued just by editing a guide.
6. For a private dance, issue individual tickets from a controlled device. Check the guest policy separately. Keep student names, ticket numbers, door credentials and private links out of any public file. For a public gathering, a connected organizer can add a registration link to the matching guide draft. That link can be forwarded.
7. The original device can admit its own tickets offline. Multiple doors require a connected issuer. A duplicate should show the first admission time. A change to the saved schedule does not update previously issued passes. Tell guests directly.

## Other ways to use it

- **Guides → York University → Open guide** opens the fictional orientation week. Compare the updated meeting point for the tour with its old venue. Save the tour and commuter meetup to see the 30-minute clash.
- **Guides → Open guide editor → Start a blank guide** starts a festival, campus or school guide. Leave the occasion blank for separate event tickets and multi-day schedules.
- **Plan an event** also offers graduation, party, wedding, meetup and community templates.
- **Guide → Create a project** lets beginners make a checklist site and Expo starter.

The [illustrated tour](Tour.html) is a separate offline overview. Download the raw file and open it locally. All examples are fictional.

## Release criteria

Before calling this pilot ready, the website, offline guide, two phone targets, issuer permissions, race conditions and synthetic pass signatures must pass the [remote checks](REMOTE-TESTS.md). Each full load wave must show 3,000 open clients and 3,000 overlapping requests with no unexpected errors. The final ledger must have exactly 3,000 distinct admissions. A failed or unexecuted run establishes no capacity.

Physical-device camera behaviour, provider acceptance and the actual school network still need separate rehearsal.
