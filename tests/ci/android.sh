#!/usr/bin/env bash
set -euo pipefail
[[ "${RUNNER_ENVIRONMENT:-}" == github-hosted && "${GITHUB_ACTIONS:-}" == true ]] || exit 2
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
image='system-images;android-35;google_apis;x86_64'
# Recent command-line tools and the emulator can default to different AVD roots.
# Give both processes the same disposable paths before creating the device.
export ANDROID_USER_HOME="$RUNNER_TEMP/wz-android"
export ANDROID_EMULATOR_HOME="$ANDROID_USER_HOME"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
sudo setfacl -m "u:$(id -un):rw" /dev/kvm
sdkmanager 'emulator' "$image"
avdmanager create avd --force -n wz_ci --path "$ANDROID_AVD_HOME/wz_ci.avd" --package "$image" --device pixel_6 <<<no
test -s "$ANDROID_AVD_HOME/wz_ci.avd/config.ini"
if [[ ! -s "$ANDROID_AVD_HOME/wz_ci.ini" ]]; then
  printf 'avd.ini.encoding=UTF-8\npath=%s\ntarget=android-35\n' "$ANDROID_AVD_HOME/wz_ci.avd" > "$ANDROID_AVD_HOME/wz_ci.ini"
fi
emulator -list-avds | grep -Fx wz_ci
emulator -avd wz_ci -port 5554 -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader -feature -Vulkan -camera-back none -camera-front none >"$RUNNER_TEMP/emulator.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
export ANDROID_SERIAL=emulator-5554
adb start-server
for i in {1..150}; do
  kill -0 "$pid" || { tail -30 "$RUNNER_TEMP/emulator.log"; exit 1; }
  if [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; then break; fi
  sleep 2
done
[[ "$(adb shell getprop sys.boot_completed | tr -d '\r')" == 1 ]]
adb shell input keyevent 82
(cd android && ./gradlew --no-daemon connectedDebugAndroidTest)
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -W -n org.weekzer0.template/.MainActivity
for i in {1..20}; do
  kill -0 "$pid" || { tail -30 "$RUNNER_TEMP/emulator.log"; exit 1; }
  adb shell uiautomator dump /sdcard/window.xml >/dev/null 2>&1 || true
  xml="$(adb exec-out cat /sdcard/window.xml 2>/dev/null || true)"
  if [[ "$xml" == *"Tickets"* && "$xml" == *"Schedule"* ]]; then
    echo "Android WebView exposes Schedule and Tickets"
    exit 0
  fi
  sleep 2
done
echo "Android did not render the expected guide navigation"
exit 1
