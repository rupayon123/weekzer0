# WeekZer0 delivery plan

WeekZer0 revives the student-facing idea behind Lassonde WeekZer0 as an independent, open-source orientation guide for any university, college, faculty, student union, or club. The reference edition uses a fictional campus. Each team owns its own edition, schedule, updates, and hosting.

## 1. Recover the earlier project and define the first release

- Locate the private Lassonde project and review its welcome, schedule, maps, reminders, and organizer experience. Carry forward useful student flows and deliberately review licensing and provenance before any code or asset reuse.
- Use MIT for the new source and original sample content. Publish an independent template so school-specific history, accounts, and branding remain outside the release.
- The first public release covers the guide, schedule, day and category filtering, event details, saved events, campus directions, checklist, and school-edition tools. Public schedules are maintained by the team that publishes each edition.

## 2. Design and build the student guide

- Lead with the school, week dates, and a direct route into the schedule. Feature a key event alongside a first-week checklist.
- Provide location, campus time zone, timing, description, and optional directions on event details. Keep saved events and checklist progress on the device where students use them.
- Use one validated school file for branding, links, content, dates, time zone, and accessibility information. Support a sample edition and a second independent example.
- Include empty states for filters and saved events, actionable load errors, keyboard focus, reduced motion, touch targets, and responsive layouts.

## 3. Give school teams a repeatable publishing route

- Start with a guided browser editor. Edit the school, orientation week, events, venues, student resources, and checklist. Preview and download the validated configuration.
- Publish via GitHub’s template and Pages workflow. A team can make the first release from a browser. Document downloading a ZIP, running locally, changing imagery and app identity, and updating a published guide.
- Include a configuration validator in CI and deployment, alongside a public demo and tagged source download. Test deployment under a repository subpath, and rehearse replacing the sample with another edition.

## 4. Deliver mobile from the shared source

- Prioritize the web guide and the iPhone app for the next prototype. Verify the iPhone Simulator build in CI and capture screenshots from the running app. Schedule further Android work after the iOS pass.
- Make the web edition installable on iPhone and Android with a Web App Manifest, icons, and an offline application shell. Include device-specific installation instructions.
- Bundle the same guide in the iOS and Android projects. Document simulator and emulator builds, independent app identifiers, icon replacement, signing, and direct distribution where supported.
- Start with the zero-cost web and development paths. App Store and Play distribution depend on the publisher’s account and platform requirements. Institutions can consider their own accounts after the free pilot.

## 5. Verify before release

| Surface | Release evidence |
| --- | --- |
| Student web | Mobile and desktop rendering, keyboard flow, event filtering and details, save persistence, checklist, directions, and offline reopen |
| School setup | Change a second school's branding and activities, export the configuration, run validation, and open that school under a different base path |
| Mobile | iOS and Android build checks, simulator or emulator launches where available, and separately recorded physical-device evidence |
| Publication | Anonymous public access to source, setup guide, demo, and release asset |
| Cost | Static files, local data, public hosting, and open tooling, with no billing credentials or subscriptions required |

## 6. Later pilot decisions

Pilot with one school team. Ask a student organizer to publish from the guide and a new student to find their first event. Decide after observing the pilot whether teams need a shared organizer dashboard, private schedules, notifications, translations, or registration integrations. Each adds ownership or operational work and can be scoped independently.

## Separate Arduino closeout

Inventory source checkouts, changes, and distributable builds. Compare them to the existing public repository and website, inspect differences for confidential data and redistributable content, publish the reviewed source and useful downloadable artifacts, and verify anonymously. Remove only replaceable artifacts or verified local duplicates after publication. GTA Free STEM and MealMirror are outside the cleanup scope.
