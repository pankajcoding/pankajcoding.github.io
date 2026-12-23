#!/bin/zsh
# Builds the Mac app into mac/build.noindex/ (ad-hoc signed, personal use). Needs only Apple's Command Line Tools.
#   zsh tracker/mac/build.sh            build
#   zsh tracker/mac/build.sh install    build, then put it in /Applications (quit the app first)
set -euo pipefail
cd "$(dirname "$0")"

NAME="Deep Work"
APP="build.noindex/$NAME.app"
if [[ "${1:-}" == install ]] && pgrep -xq "$NAME"; then
  echo "$NAME is running. Quit it (⌘Q) and run this again." >&2
  exit 1
fi

rm -rf build.noindex
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" build.noindex/icon.iconset
swiftc -O -swift-version 5 -target "$(uname -m)-apple-macos14.0" Sources/main.swift -o "$APP/Contents/MacOS/$NAME"

for s in 16 32 128 256; do
  sips -z $s $s ../icon-512.png --out build.noindex/icon.iconset/icon_${s}x${s}.png >/dev/null
  sips -z $((s * 2)) $((s * 2)) ../icon-512.png --out build.noindex/icon.iconset/icon_${s}x${s}@2x.png >/dev/null
done
iconutil -c icns build.noindex/icon.iconset -o "$APP/Contents/Resources/AppIcon.icns"

cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleExecutable</key><string>Deep Work</string>
    <key>CFBundleIdentifier</key><string>io.github.pankajcoding.tracker</string>
    <key>CFBundleName</key><string>Deep Work</string>
    <key>CFBundleIconFile</key><string>AppIcon</string>
    <key>CFBundlePackageType</key><string>APPL</string>
    <key>CFBundleShortVersionString</key><string>1.0</string>
    <key>CFBundleVersion</key><string>1</string>
    <key>LSMinimumSystemVersion</key><string>14.0</string>
    <key>LSUIElement</key><true/>
    <key>NSHighResolutionCapable</key><true/>
    <key>NSMicrophoneUsageDescription</key><string>To dictate journal entries.</string>
    <key>NSSpeechRecognitionUsageDescription</key><string>To turn what you dictate into text.</string>
    <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict>
</plist>
PLIST

codesign --force --sign - "$APP"
echo "Built $APP"

if [[ "${1:-}" == install ]]; then
  rm -rf "/Applications/$NAME.app"
  ditto "$APP" "/Applications/$NAME.app"
  echo "Installed /Applications/$NAME.app"
fi
