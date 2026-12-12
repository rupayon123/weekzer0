# Mobile editions

A school can share the HTTPS link and direct students to **Guide → Install the guide**. A browser-installed app has a home-screen icon and caches the published guide after the first successful online visit. No store account is needed for web distribution.

The source also includes Capacitor iOS and Android projects for local builds. These package the same guide and campus data so the schedule is available on the first native run without internet.

## Student data on a device

- The apps load the bundled guide from Capacitor’s local WebView. The schedule and checklist work offline. External links, registration forms, and online maps still depend on connectivity. Schools can import a new reviewed file under **Schools**. Changing the bundled default guide requires a new native build.
- Saved events and checklist progress use the app’s local WebView storage. Each installation has its own copy. Treat saved progress as device-specific and expect to start fresh after reinstalling, clearing app data, or moving to another device.
- iOS asks the system to exclude the app’s WebKit, cookie, and HTTP storage folders from backup. The app hides its content in app-switcher snapshots when it becomes inactive. The exclusion applies to the folders RallyRibbon marks and depends on iOS honoring the flags.
- Android disables app backup and supplies explicit cloud backup and device transfer exclusions for Android 12 and later. Data transfer behavior depends on the device and its operating system. Android 13 and later also suppress the app’s Recents snapshot. On earlier Android versions the system may show the last screen in Recents.
- These settings apply to the native app. The browser-installed edition follows its browser’s storage and migration policies. Existing backups, screenshots taken by the user, and exported copies are managed outside the app. Publish a guide containing material approved for its audience, since anyone with a copy of a native build can read its bundled assets.

Android Back follows the guide’s WebView history and hands control back to Android at the start of that history. On iOS, use the guide’s navigation controls. Student guide features ask for no runtime permissions. The staff check-in desk can ask for camera access when a staff member starts the QR scanner. Camera permission and scanner compatibility depend on the browser or native WebView, and the guide remains usable on devices without a camera. Android retains its standard internet permission for WebView networking.

## Build and preview

1. Configure `public/campus.json` as in the [publishing guide](PUBLISH.md).
2. Install Node.js 22 or newer, then run `npm ci` and `npm run mobile:sync`.
3. For iOS, install Xcode on a Mac. Run `npm run ios`, choose a simulator in Xcode, and press Run.
4. For Android, install Android Studio, its bundled JDK, and the SDK version specified in `android/variables.gradle`. Run `npm run android`, choose an emulator or connected Android device, and press Run. Build an Android development APK with `./gradlew assembleDebug` from `android/`, or run **Android build** in the public template’s Actions tab and download its APK artifact.

## Prepare your own native identity

- Set your app name and package identifier in `capacitor.config.json`.
- In Xcode, update the App target’s bundle identifier and display name, then replace the AppIcon assets.
- In Android Studio, update `namespace` and `applicationId` in `android/app/build.gradle`, move the Java activity into its new package and update the package declaration, and update the application and activity names in `android/app/src/main/res/values/strings.xml`. Replace the mipmap launcher assets and adaptive icon foreground/background.
- Rebuild and sync after every campus or web asset change. Check a fresh installation before providing a build to students.
- Android APK sharing and store distribution require the appropriate signing and device policies. Use a protected release signing key for distribution. Keep keystores out of the source repository.

The web app, simulator and emulator paths require no publishing enrollment. Apple App Store and TestFlight distribution generally require Apple Developer Program membership. Eligible educational institutions can ask Apple about a fee waiver. Google Play requires a developer account with a registration fee and may require pre-release testing. The school can decide separately whether to use its own publishing account.

[Capacitor environment setup](https://capacitorjs.com/docs/getting-started/environment-setup) · [Apple developer membership](https://developer.apple.com/help/account/basics/about-your-developer-account) · [Google Play registration](https://support.google.com/googleplay/android-developer/answer/6112435)

## Connected schools

Set the two HTTPS addresses in `public/service.js` before syncing. A holder can paste a registration link or a private ticket under **Tickets**. Native builds use the same trusted issuer as the school website. A private pass can open its signed Apple download or Google Save flow in a browser. If an operating system does not hand off to Wallet, show the in-app QR and keep the device private. See [Wallet configuration](../issuer/WALLETS.md).
