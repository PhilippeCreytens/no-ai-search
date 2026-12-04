#!/usr/bin/env bash
# Builds the signed Mac app, installs it in /Applications, and unregisters
# every other copy of it (Xcode Debug builds, archives, old builds) so Safari
# lists the extension only once. No build files are deleted.
#
# Use this for the Mac instead of pressing Run in Xcode. Use Xcode's Run only
# for the iPhone. Running the Mac scheme from Xcode registers another copy;
# just run this script again afterwards.
#
# Signing needs your Apple development team, which is kept out of the project
# file. Put it in safari/Local.xcconfig (not checked in):
#   DEVELOPMENT_TEAM = <your team ID>
set -euo pipefail
cd "$(dirname "$0")/No AI Search"

APP="/Applications/No AI Search.app"
LSREG=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
LOCAL_XCCONFIG="../Local.xcconfig"

if [[ ! -f "$LOCAL_XCCONFIG" ]]; then
  echo "Missing safari/Local.xcconfig. Create it with your Apple team ID:"
  echo "  DEVELOPMENT_TEAM = <your team ID>"
  exit 1
fi

echo "Building..."
xcodebuild -project "No AI Search.xcodeproj" -scheme "No AI Search (macOS)" \
  -configuration Release -derivedDataPath ../build -allowProvisioningUpdates \
  -xcconfig "$LOCAL_XCCONFIG" build \
  | grep -E "error:|BUILD"

echo "Installing to $APP"
# Replace the old copy rather than merging into it: a file left over from an
# older build would break the app's signature.
rm -rf "$APP"
ditto "../build/Build/Products/Release/No AI Search.app" "$APP"

echo "Unregistering other copies:"
"$LSREG" -dump | sed -n 's/^path: *\(.*\/No AI Search\.app\) (0x[0-9a-f]*)$/\1/p' | sort -u |
  while IFS= read -r copy; do
    [[ "$copy" == "$APP" ]] && continue
    echo "  $copy"
    pluginkit -r "$copy/Contents/PlugIns/No AI Search Extension.appex" 2>/dev/null || true
    "$LSREG" -u "$copy" 2>/dev/null || true
  done

"$LSREG" -f "$APP"
pluginkit -a "$APP/Contents/PlugIns/No AI Search Extension.appex"
open "$APP"
echo "Done. If Safari still lists an old copy, quit and reopen Safari."
