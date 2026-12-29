#!/bin/bash
# Make the apps that open with a double-click.   ./build.sh          both, into build/
# Nothing is signed for other Macs, uploaded or sent; see README.md before giving one to anybody.
set -e; cd "$(dirname "$0")"
[ -d /Applications/Xcode.app ] && export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
python3 packages/build.py .build/packages
swift build -c release --arch arm64 --arch x86_64 -Xswiftc -file-prefix-map -Xswiftc "$PWD=." 2>&1 | grep -E "error|warning: |Compiling|Build" | tail -3
BIN=$(swift build -c release --arch arm64 --arch x86_64 --show-bin-path)
rm -rf build; mkdir -p build
app() { # name, program, id, pages to leave out
  local A="build/$1.app/Contents"; mkdir -p "$A/MacOS" "$A/Resources"; cp "$BIN/$2" "$A/MacOS/"; cp -R screens "$A/Resources/"; cp -R .build/packages "$A/Resources/packages"; cp -R licenses "$A/Resources/"; cp icon.icns "$A/Resources/"
  for f in $4; do rm "$A/Resources/screens/$f"; done
  cat > "$A/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>$1</string><key>CFBundleDisplayName</key><string>$1</string><key>CFBundleIdentifier</key><string>$3</string>
<key>CFBundleExecutable</key><string>$2</string><key>CFBundleIconFile</key><string>icon</string><key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>0.1.0</string><key>CFBundleVersion</key><string>1</string><key>LSMinimumSystemVersion</key><string>12.0</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSLocalNetworkUsageDescription</key><string>Picturelight Setup finds your LG TV on your home network and puts Picturelight on it.</string>
</dict></plist>
P
}
app "Picturelight Setup" SetupApp home.gallery.setup "tv.html tv.js"
app "Picturelight Setup Practice" PracticeApp home.gallery.setup.practice ""
cp "$BIN/PretendShell" "build/Picturelight Setup Practice.app/Contents/MacOS/"
# The folders of the computer it was built on stay out of what other people get.
for f in build/*.app/Contents/MacOS/*; do strip -S -x "$f" 2>/dev/null; ! grep -qaF "$HOME/" "$f" || { echo "$f still names a folder on this computer"; exit 1; }; done
# Sealed whole, so that a downloaded copy is only from an unknown developer to macOS, and not damaged.
for a in build/*.app; do codesign --force --deep -s - "$a" && codesign --verify --deep --strict "$a"; done
du -sh build/*.app
