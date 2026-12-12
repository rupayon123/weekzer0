#!/usr/bin/env bash
set -euo pipefail
[[ "${RUNNER_ENVIRONMENT:-}" == github-hosted && "${GITHUB_ACTIONS:-}" == true ]] || exit 2
# Use an installed Xcode 26+ and matching iOS runtime.
developer="$(find /Applications -maxdepth 1 -name 'Xcode_26*.app' | sort -V | tail -1)"
if [[ -n "$developer" ]]; then export DEVELOPER_DIR="$developer/Contents/Developer"; fi
xcodebuild -version
device="$(xcrun simctl list devices available -j | python3 -c '
import sys,json
items=json.load(sys.stdin)["devices"]
phones=[(tuple(map(int,k.split("iOS-")[1].split("-"))),d["udid"]) for k,v in items.items() if ".iOS-" in k for d in v if d["name"].startswith("iPhone") and d["isAvailable"]]
print(max(phones)[1])')"
xcrun simctl boot "$device" || xcrun simctl bootstatus "$device" -b
trap 'xcrun simctl shutdown "$device" >/dev/null 2>&1 || true' EXIT
xcodebuild -quiet -project ios/App/App.xcodeproj -scheme App -configuration Debug \
  -destination "platform=iOS Simulator,id=$device" -derivedDataPath "$RUNNER_TEMP/derived" CODE_SIGNING_ALLOWED=NO build
app="$RUNNER_TEMP/derived/Build/Products/Debug-iphonesimulator/App.app"
bundle="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app/Info.plist")"
test -s "$app/public/campus.json"
test -s "$app/public/tickets.js"
if grep -q '"demo":true' "$app/public/campus.json"; then
  test -s "$app/public/northern.html"
  echo 'Northern sample included in the iPhone bundle'
fi
xcrun simctl bootstatus "$device" -b
xcrun simctl install "$device" "$app"
pid="$(xcrun simctl launch "$device" "$bundle" | awk 'END {print $NF}')"
sleep 8
[[ "$pid" =~ ^[0-9]+$ ]] && kill -0 "$pid" || { echo 'App process did not stay running'; exit 1; }
echo 'iPhone Simulator app stayed open with its bundled guide'
# Use on-runner OCR to confirm the WebView drew the student interface. Discard
# screenshots in the ephemeral runner. No data is sent to an OCR provider.
cat > "$RUNNER_TEMP/guide.swift" <<'SWIFT'
import Foundation
import Vision
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = false
let image = URL(fileURLWithPath: CommandLine.arguments[1])
try VNImageRequestHandler(url: image, options: [:]).perform([request])
let words = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
    .joined(separator: " ").lowercased()
let nav = ["schedule", "tickets", "my plan", "guide"]
if nav.filter({ words.contains($0) }).count < 2 { exit(1) }
print("iPhone Simulator rendered guide navigation")
SWIFT
xcrun swiftc "$RUNNER_TEMP/guide.swift" -o "$RUNNER_TEMP/recognize"
for attempt in 1 2 3; do
  xcrun simctl io "$device" screenshot "$RUNNER_TEMP/student.png"
  if "$RUNNER_TEMP/recognize" "$RUNNER_TEMP/student.png"; then exit 0; fi
  sleep 4
done
echo 'Student navigation was not detected in the simulator'
exit 1
