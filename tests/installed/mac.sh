#!/bin/bash
# Installs the Mac app from its disk image, starts it twice and takes pictures. Usage: tests/installed/mac.sh IMAGE.dmg
set -euo pipefail
hdiutil attach "$1" -nobrowse -quiet -mountpoint /tmp/c14-image
app="/Applications/C-14 Lab Study.app"
cp -R "/tmp/c14-image/C-14 Lab Study.app" /Applications/ && hdiutil detach /tmp/c14-image -quiet
codesign --verify --deep --strict "$app" && echo "signature is intact"
lipo -archs "$app/Contents/MacOS/"* # must list x86_64 and arm64
for run in first second; do
  open "$app"; sleep 12
  pgrep -f "C-14 Lab Study.app/Contents/MacOS" > /dev/null || { echo "the app closed by itself"; exit 1; }
  screencapture -x "shots/mac-$run.png"
  osascript -e 'quit app "C-14 Lab Study"' || pkill -f "C-14 Lab Study.app/Contents/MacOS"; sleep 3
done
# The Intel half, through Rosetta where this machine has it.
if arch -x86_64 /usr/bin/true 2>/dev/null; then
  arch -x86_64 "$app/Contents/MacOS/"* & sleep 15; kill -0 $! && echo "the Intel version starts too"; screencapture -x shots/mac-intel.png; kill $!
fi
echo "The Mac app starts."
