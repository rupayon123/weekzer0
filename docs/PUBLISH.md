# Publish your event guide

You can share reviewed guide files locally or host the guide on your own infrastructure. For one-day events start with the [invitation studio](TOUR.md). The optional GitHub Pages route needs an account and a public schedule. Add only information you intend to share with anyone who visits the guide.

## 1. Prepare your edition

1. Open **Guides → Open guide editor** in this local edition. Choose **Start a blank guide**.
2. Change the app name, host name, guide label, welcome text, dates, colour, and campus time zone. An edition ID such as `my-college-winter-2027` keeps student saves unique. Keep the same ID when updating that edition.
3. Replace the sample events, checklist, and links. Use one event record per session. Enter times in the campus time zone, use unique stable event IDs, and use the same event ID in **Featured event ID** if you want that event highlighted. Optional campus and group fields create filters when suitable. An event with a blank group or **Everyone** appears when a student filters to their group.
4. Add directions, accessibility details, and registration URLs where relevant. Use HTTPS links. A hybrid or virtual session can use the venue field and a public joining or registration link.
5. Turn off **Mark this guide as a fictional sample** when all sample content has been replaced. Use **Preview edition**, check the student views, then exit preview and **Download campus.json**. Keep a copy of the file for later updates.

## 2. Copy the project

1. For an approved public release, use a school-controlled repository containing this reviewed version. Keep the original license and notices. Keep keys, databases, personal data and private school assets out of the repository.
2. In the new repository, open **public → campus.json**, click the pencil icon, and replace the contents with the text from the downloaded file. Commit to the default branch. Alternatively, upload the downloaded file into the `public` folder with the exact name `campus.json`.
3. Under **Settings → Pages**, choose **GitHub Actions** as the source. If the site has a custom domain, the repository owner can configure it separately.
4. Open **Actions → Publish guide → Run workflow**, choose the default branch, and run it. Open the completed deployment link shown in the run or on the Pages settings screen. For a project site it usually looks like `https://YOUR-ACCOUNT.github.io/YOUR-REPOSITORY/`.

If your organization restricts Pages or Actions, a repository administrator can enable them or you can deploy the generated `dist/` folder on a school static web host.

## 3. Verify and share

1. Open the link in a private browser window. Confirm your school name, time zone, dates, artwork and event details. Follow an accessibility resource, a directions link, and a registration link if present.
2. Test the guide on a phone. In iPhone Safari, open the share sheet and choose **Add to Home Screen**. In Android Chrome, open the browser menu and choose **Install app** or **Add to Home screen** where available.
3. Open the guide online once before testing it offline. Registration and maps that link to external services still require connectivity.
4. Share the URL. When the schedule changes, edit the same school file and run the approved manual release again. Students receive the updated guide after an online visit updates the worker. An already-open tab may need to be reopened.

## Images and app icon

Replace `public/assets/campus.webp` with a campus photograph you may publish. Keep the filename, use a landscape crop, and check that the mobile and desktop versions look good. Replace `public/assets/icon-192.png` and `public/assets/icon-512.png` to use your own home-screen icon. Keep the main artwork in the centre of the icon for maskable Android icons. The native projects have their own app icon assets.

## Download instead of copying on GitHub

Unzip this local RallyRibbon source package and replace `public/campus.json`. Install [Node.js](https://nodejs.org/), run `npm run check` and `npm run build`, then upload the contents of `dist/` to any HTTPS static host. Preview locally with `npm start`. You can preserve the source in any Git host or in a school-managed fileshare.

[GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site) · [Using a GitHub template](https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-repository-from-a-template)
