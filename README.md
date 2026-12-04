# WeekZer0

An open-source orientation guide for universities, colleges, faculties, and student groups. Publish your own schedule and campus guide on the web, and students can add it to their phone's home screen.

- [Open the demo](https://rupayon123.github.io/weekzer0/)
- [Create a school edition](docs/PUBLISH.md)
- [Build the iOS and Android apps](docs/MOBILE.md)
- [Download the source ZIP](https://github.com/rupayon123/weekzer0/archive/refs/heads/main.zip)

Students can search and filter events, open accessibility and directions details, and see saved events grouped by day. After the web guide has loaded and cached once, the schedule, saved plans, and first-week checklist work offline. Registration, directions, and resource links use the organization’s own services.

## Run locally

Install Node.js 22 or newer. Then run these commands from the project folder:

    npm run check
    npm run build
    npm start

Open http://127.0.0.1:4173. The web build has no dependencies to install. Use `npm ci` when building either native app.

Edit `public/campus.json` or use **School setup** in the web guide. The fictional example in `examples/cedar-college.json` shows a winter edition with a different time zone. Run `npm run build -- --campus=examples/cedar-college.json` to build it locally.

## Project layout

| Path | Purpose |
| --- | --- |
| `public/campus.json` | School name, dates, events, resources and checklist |
| `public/` | Student guide, editor and original demo artwork |
| `scripts/` | Validation, build, offline worker and local web server |
| `ios/`, `android/` | Native app projects that embed the compiled guide |
| `docs/` | School publishing, mobile instructions and project plan |

The guide reads a public configuration file. Bookmarks and checklist progress stay in browser or app storage on the device. The template has no account system, analytics, or database.

[MIT license](LICENSE) · [Planning and delivery milestones](docs/PLAN.md) · [Research and scope](docs/RESEARCH.md)
