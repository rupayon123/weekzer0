# Contributing to RallyRibbon

RallyRibbon helps people plan events and share a schedule, from a prom to a community festival. Contributions from first-time developers, students, organizers and accessibility reviewers are welcome. The project's original source is available under the [MIT license](LICENSE). The npm packages remain marked private to prevent accidental registry publication. You may fork, adapt and redistribute the source under its license.

## Start small

- Improve a fictional high-school, college or university schedule in [examples](examples/).
- Help someone using a keyboard, screen reader or smaller phone find a room change.
- Improve the language on a ticket or explain a confusing step in the [tour](docs/TOUR.md).
- For ticketing changes, use local sample data and document the effect on retries, capacity and duplicate scans.

## Changing the invitation studio

The app uses `public/occasion.js` and `public/occasion.css`. Keep the invitation separate from registration and individual admission codes. The portable [studio](docs/Studio.html) contains those sources, the public model, element helpers and embedded artwork. Keep both versions in sync. Use fictional hosts and locations for examples.

## Prepare a change

1. Fork the repository and start from the branch containing this guide. Keep the change focused.
2. Follow the [setup guide](README.md). The web guide needs Node 22 or newer. The optional issuer needs Node 24 or newer.
3. Use fictional examples. Only contribute artwork you have permission to distribute. Preserve existing third-party notices. Do not include student details, real tickets or access keys.
4. In your pull request, explain the student or organizer problem, how to reproduce it and which platforms you checked. Call out anything still untested.

Never point the crowd test at a public service. The [remote suite](docs/REMOTE-TESTS.md) is isolated to ephemeral GitHub-hosted runners.

If a report involves a security issue or personal information, use private reporting if available. Avoid putting sensitive details in a public issue.
