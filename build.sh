#!/usr/bin/env bash
# Builds everything into dist/ (runs the tests first):
#
#   no-ai-search-<version>-chromium.zip  upload to the Chrome Web Store or Edge Add-ons
#   no-ai-search-<version>-firefox.zip   unsigned Firefox build (upload to addons.mozilla.org)
#   No-AI-Search-Installer-<version>.zip installer: the extension plus install scripts
#                                        for Mac and Windows (Chrome, Edge, and
#                                        Firefox if a signed .xpi is present)
#
# Firefox signing: Firefox only installs add-ons signed by Mozilla. This script
# doesn't sign; if a signed dist/no-ai-search-<version>.xpi already exists, the
# installer includes it. Otherwise the installer is built without Firefox support.
set -euo pipefail
cd "$(dirname "$0")"

node test/test.js

version=$(node -p "require('./extension/manifest.json').version")
WEB_EXT="web-ext@10.8.0"
copy_ext() { rsync -a --exclude '.*' --exclude '_metadata' extension/ "$1/"; }
dist="$PWD/dist"
mkdir -p "$dist"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# --- Chrome and Edge ---------------------------------------------------------
copy_ext "$tmp/chromium"
(cd "$tmp/chromium" && zip -qr -X "$tmp/chromium.zip" .)
mv -f "$tmp/chromium.zip" "$dist/no-ai-search-$version-chromium.zip"
echo "Built dist/no-ai-search-$version-chromium.zip"

# --- Firefox -----------------------------------------------------------------
# Same files; Firefox needs an event-page background script instead of a
# service worker, and an add-on ID.
copy_ext "$tmp/firefox"
node - "$tmp/firefox/manifest.json" <<'EOF'
const fs = require('fs');
const file = process.argv[2];
const m = JSON.parse(fs.readFileSync(file, 'utf8'));
m.background = { scripts: ['background.js'] };
m.browser_specific_settings = {
  gecko: {
    id: '{ff076fc3-6cf5-405a-8948-36c77ae38bff}',
    strict_min_version: '140.0',
    data_collection_permissions: { required: ['none'] },
  },
  gecko_android: { strict_min_version: '142.0' },
};
fs.writeFileSync(file, JSON.stringify(m, null, 2) + '\n');
EOF
if npx --yes "$WEB_EXT" lint --source-dir "$tmp/firefox" --self-hosted --output text >"$tmp/lint.txt" 2>&1; then
  sed -n '/^Validation Summary/,$p' "$tmp/lint.txt"
else
  cat "$tmp/lint.txt"
  echo "The Firefox build failed Mozilla's validator (output above)."
  exit 1
fi
(cd "$tmp/firefox" && zip -qr -X "$tmp/firefox.zip" .)
mv -f "$tmp/firefox.zip" "$dist/no-ai-search-$version-firefox.zip"
echo "Built dist/no-ai-search-$version-firefox.zip"

xpi="$dist/no-ai-search-$version.xpi"
if [[ -f "$xpi" ]]; then
  echo "Signed Firefox build: dist/no-ai-search-$version.xpi"
  if [[ -n "$(find extension -type f -newer "$xpi" -not -path '*/_metadata/*' -not -name '.*' -print -quit)" ]]; then
    echo "WARNING: extension/ changed after this version was signed, so the Firefox build in the"
    echo "         installer is older than the Chrome/Edge one. Bump \"version\" in"
    echo "         extension/manifest.json and get the new version signed."
  fi
else
  echo "No signed Firefox build for $version: the installer won't include Firefox."
fi

# --- Installer ---------------------------------------------------------------
pkg="$tmp/installer/No AI Search"
mkdir -p "$pkg"
cp -R "$tmp/chromium" "$pkg/extension"
[[ -f "$xpi" ]] && cp "$xpi" "$pkg/no-ai-search.xpi"
cp "installer/Install on Mac.command" "$pkg/"
perl -pe 's/\r?\n/\r\n/' "installer/Install on Windows.cmd" > "$pkg/Install on Windows.cmd"
chmod +x "$pkg/Install on Mac.command"
perl -pe 's/\r?\n/\r\n/' "installer/READ ME FIRST.txt" > "$pkg/READ ME FIRST.txt"
(cd "$tmp/installer" && zip -qr -X "$tmp/installer.zip" "No AI Search")
mv -f "$tmp/installer.zip" "$dist/No-AI-Search-Installer-$version.zip"
echo "Built dist/No-AI-Search-Installer-$version.zip"
