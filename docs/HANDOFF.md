# RallyRibbon manual review handoff

Use two fictional school editions with distinct edition IDs. Give both editions an event and a checklist item with matching IDs so the review can catch state leaking across schools.

## Create and update a school edition

1. In **Guide setup**, enter a school name, edition dates, campus time zone, an event, and a checklist item. Use **Preview edition** to confirm the schedule and campus details, then **Download campus.json**. Import the exported file and confirm it restores the same edition.
2. Save the event and finish the checklist item in the first edition. Open the second edition in the same browser profile and confirm both items start untouched. Return to the first edition and confirm its progress is intact.
3. Change the first edition’s event venue and directions while keeping the edition and event IDs. Make the update available in the review environment. Confirm **Schedule**, event details, and **My plan** show the new venue and that the student’s bookmark and checklist progress carry forward.

## Check offline updates on the web

1. Open the first edition online. Disconnect and reopen it. Confirm the last loaded schedule, saved event, and checklist are available.
2. While the student stays offline, make another venue update available. Confirm the offline guide keeps the previous venue. Reconnect and reopen the guide so the service worker can pick up the update. Disconnect again and confirm the new venue is available offline with the same personal progress.

## Check the native app lifecycle

1. Use the native targets in [Mobile editions](MOBILE.md). On a fresh install, open the app offline and confirm the bundled school and schedule appear. Save an event and finish a checklist item, then background, resume, force-close, and reopen the app. Confirm both changes persist.
2. Install the updated build over the first using the same app identity and edition ID. Launch offline and confirm it shows the new bundled venue with existing progress. In a separate fresh install, confirm personal progress starts empty.

Record the edition, platform, build, and connectivity for each scenario. For any mismatch, record the expected and observed behavior and the steps that reproduce it.

## Future ticket desk review

Run only on an approved, isolated environment with fictional events and synthetic users. Include a single-seat race, two scans at separate doors, same-key claim retries, attempts with the wrong event, camera denial, unplugging a scanner, a disconnected gate, and back-navigation while a request is in flight. Check that staff-only actions are refused to a door key and a visitor, that a closed desk stops the camera, and that secrets never enter the public artifact. Rehearse native Wallet handoff separately with authorized test credentials. [Scale planning](COMPARISON.md) covers later load work.

## Optional remote build work

The manual **Prepare website files** workflow packages only the site artifact. It never publishes. The separate manual **iOS build** workflow targets a simulator, and **Android build** produces a development APK. These options require a reviewed source repository and authorized runner use. Check the organization's runner entitlement first. **Publish guide** is a separate release action with an external effect. No workflows have been started for this local edition.
