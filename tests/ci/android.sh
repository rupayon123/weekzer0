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
# A crashed emulator process is distinct from an app or test failure.
# Retry once on a different software renderer only if the host process exits.
# A second emulator must run the same instrumentation and UI checks from scratch.
adb start-server
pid=''
cleanup() {
  if [[ -n "$pid" ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  fi
}
trap cleanup EXIT
verify_guide() {
  local i xml
  for i in {1..150}; do
    kill -0 "$pid" || return 1
    if [[ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; then break; fi
    sleep 2
  done
  [[ "$(adb shell getprop sys.boot_completed | tr -d '\r')" == 1 ]] || return 1
  adb shell input keyevent 82 || return 1
  (cd android && ./gradlew --no-daemon connectedDebugAndroidTest) || return 1
  adb install -r android/app/build/outputs/apk/debug/app-debug.apk || return 1
  adb shell am start -W -n org.weekzer0.template/.MainActivity || return 1
  for i in {1..20}; do
    kill -0 "$pid" || return 1
    adb shell uiautomator dump /sdcard/window.xml >/dev/null 2>&1 || true
    xml="$(adb exec-out cat /sdcard/window.xml 2>/dev/null || true)"
    if [[ "$xml" == *"Tickets"* && "$xml" == *"Schedule"* ]]; then
      echo "Android WebView exposes Schedule and Tickets"
      return 0
    fi
    sleep 2
  done
  return 1
}

ulimit -c 0
port=5554
for renderer in lavapipe swiftshader; do
  echo "Launching an Android virtual device with $renderer"
  export ANDROID_SERIAL="emulator-$port"
  log="$RUNNER_TEMP/emulator-$renderer.log"
  emulator -avd wz_ci -port "$port" -wipe-data -no-window -no-audio -no-boot-anim -no-snapshot \
    -gpu "$renderer" -feature -Vulkan -camera-back none -camera-front none >"$log" 2>&1 &
  pid=$!
  if verify_guide; then exit 0; fi
  tail -30 "$log"
  if kill -0 "$pid" 2>/dev/null; then
    echo 'Emulator is still running. Android verification failed.'
    exit 1
  fi
  wait "$pid" || true
  pid=''
  if [[ "$renderer" == lavapipe ]]; then
    echo '::warning::The emulator process stopped unexpectedly. Repeating all Android checks on a clean virtual device with SwiftShader.'
    port=5556
  fi
done
echo 'Both Android virtual devices stopped before verification finished.'
exit 1
