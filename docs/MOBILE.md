# Mobile editions

A school can share the HTTPS link and direct students to **Campus guide → Install the guide**. A browser-installed app has a home-screen icon and caches the published guide after the first successful online visit. No store account is needed for web distribution.

The source also includes Capacitor iOS and Android projects for local builds. These package the same guide and campus data so the schedule is available on the first native run without internet.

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
