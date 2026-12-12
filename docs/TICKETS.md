# Running an event

For a single occasion, **Home → Set up admission** starts one desk covering the whole schedule. The host, event name, time zone, date, venue and hours must match when attaching a registration link back to a guide. Each guest still receives their own ticket. The invitation page, saved guide and activity bookmarks do not grant entry. Keep private events off public registration links.

## A club meeting on one device

1. Open **Tickets → Event desk**. Use a device and browser profile controlled by the organizer. Enter public event details and select **Create device event**.
2. Choose **Issue one ticket** once per attendee. Print the pass on the web, copy the private link or provide the holder with the QR image. On a phone without a configured public website the copied pass is a portable string for **My tickets**. Never share the list of issued tickets or the organizer device.
3. To replace a lost copy, use **Issued tickets** and reopen that ticket. Creating another ticket uses another seat.
4. At the door, return to the same device and browser profile. Check the name and date, then select **Start camera** or use the number field. The ledger is stored in IndexedDB. A second device has no copy of it. Avoid private browsing and clearing site data. Anyone with the organizer browser profile can access its local desk.
5. Stop scanning when finished. Use **Delete local desk** only when the tickets are no longer needed. This invalidates all tickets for that desk.

## A larger event with multiple entrances

1. The organizer configures an HTTPS guide, an HTTPS ticket issuer and a shared database. Use a dedicated issuer and database per independent organization. Set the public addresses in `public/service.js` before preparing the website and native builds. Keep the website address specific to the correct guide directory.
2. In **Event desk**, choose **Connect shared desk** with the organizer key before filling the event form. Select **Create shared event**. Share the registration link or its invitation QR. Use **Add to guide draft** to add the event and its registration link to the matching draft. Preview it and review the exported file. This action never publishes anything.
3. Attendees open the invite or paste it under **My tickets**. Compare the time against the current local timetable, then request one ticket. Keep a private copy. An unfinished request can be recovered with the same request ID. A different browser, or a cleared profile, represents a new request.
4. Give door staff the gate credential, distinct from the organizer credential. They can open an existing desk and check in tickets. On a shared device leave Tickets and close the session when done. The ticket issuer needs the internet or a reachable school network at each entrance.
5. The invitation QR opens registration. Only the ticket QR admits someone. **Keep scanning** continues after a successful scan. A duplicate, network error or invalid code stops the camera for staff attention. With a keyboard scanner, focus the ticket field and use an Enter suffix. If a request times out, retry the same ticket. Confirm the original time before deciding whether a guest has already passed.
6. Before launch, rehearse the real operating conditions with synthetic guests, define who can access the desk and how long the issuer keeps records, and document a fallback plan for an outage.

## Privacy and operational limits

- The desk checks possession of a random ticket, without collecting a name or student ID. Anyone with a copy can present it. The first admission wins. A public link allows multiple independent requests. Private, age-restricted or identity-verified events need additional school controls.
- Store only approved public school content. Check-in timestamps and ticket identifiers are sensitive. Avoid shared accounts, public ticket URLs in logs, screenshots of other guests’ codes and school credentials on student devices.
- Camera decoding is local to the device. The shared desk submits the event ID and ticket number. It never sends camera frames. A manual number works if the camera is unavailable.
- The schedule can show a changed venue after the school issues a new guide. Issued tickets retain their original details. Contact attendees about changes separately. Existing Wallet passes have no automatic updates in this version.
- Editing a plan never cancels a ticket. Removing a ticket from a phone removes that saved copy. Ticket cancellation, automatic waitlists, email campaigns, payments and attendance by name are outside the current flow.
- A local desk and a connected desk are separate authorities. Avoid two desks for the same admission list. A connected desk never silently falls back to a separate offline guest list.
