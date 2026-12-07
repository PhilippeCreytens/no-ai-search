#!/usr/bin/env bash
# No AI Search installer for Mac: Google Chrome, Microsoft Edge and Firefox.
#
# Browsers don't let any script install an extension entirely by itself, so
# each browser needs one confirmation click; this script prints exactly what to
# click. Running it again installs a newer version.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
src="$here/extension"
xpi="$here/no-ai-search.xpi"
dest="$HOME/Library/Application Support/No AI Search/extension"

if [[ ! -f "$src/manifest.json" ]]; then
  echo "Can't find the \"extension\" folder next to this script."
  echo "Unzip the whole download first, then run the script from the unzipped folder."
  exit 1
fi

has() { open -Ra "$1" 2>/dev/null; }
browsers=()
has "Google Chrome" && browsers+=("Google Chrome")
has "Microsoft Edge" && browsers+=("Microsoft Edge")
has "Firefox" && browsers+=("Firefox")

if [[ ${#browsers[@]} -eq 0 ]]; then
  echo "No supported browser found. Install Google Chrome, Microsoft Edge or Firefox and run this again."
  exit 1
fi

copied=false
installed=false
copy_extension() {
  $copied && return
  mkdir -p "$dest"
  rsync -a --delete --exclude '.*' "$src/" "$dest/"
  printf '%s' "$dest" | pbcopy
  copied=true
}

install_chromium() { # $1 app name, $2 extensions page, $3 where the Developer mode switch is
  copy_extension
  cat <<EOF

=== $1 ===
$1 is opening. Then:
  1. Type $2 in the address bar and press Return.
  2. Turn on "Developer mode" ($3).
  3. Click "Load unpacked".
  4. Press Cmd+Shift+G, then Cmd+V to paste the folder path (it's on your
     clipboard), press Return, then click "Select".
Already installed? Just click the reload icon on "No AI Search" instead.
EOF
  open -a "$1" "$2" 2>/dev/null || open -a "$1" || true
  installed=true
}

install_firefox() {
  echo
  echo "=== Firefox ==="
  if [[ ! -f "$xpi" ]]; then
    echo "This download doesn't include the Firefox version, so nothing was installed in Firefox."
    return
  fi
  echo "Firefox is opening and will ask to add \"No AI Search\". Click \"Add\"."
  open -a "Firefox" "$xpi"
  installed=true
}

install() {
  case "$1" in
    "Google Chrome") install_chromium "Google Chrome" "chrome://extensions" "switch at the top right" ;;
    "Microsoft Edge") install_chromium "Microsoft Edge" "edge://extensions" "in the menu on the left, near the bottom" ;;
    "Firefox") install_firefox ;;
  esac
}

echo "No AI Search installer"
if [[ ${#browsers[@]} -eq 1 ]]; then
  install "${browsers[0]}"
else
  echo
  echo "Which browser should it be installed in?"
  for i in "${!browsers[@]}"; do echo "  $((i + 1))) ${browsers[$i]}"; done
  echo "  a) All of them"
  read -r -p "Type a number or a: " pick </dev/tty
  if [[ "$pick" == [aA] ]]; then
    for b in "${browsers[@]}"; do install "$b"; done
  elif [[ "$pick" =~ ^[0-9]+$ ]] && (( 10#$pick >= 1 && 10#$pick <= ${#browsers[@]} )); then
    install "${browsers[$((10#$pick - 1))]}"
  else
    echo "Not a valid choice. Run the installer again."
    exit 1
  fi
fi

echo
if $installed; then
  echo "Once you've done the steps above, your Google, Bing and DuckDuckGo searches get \" -ai\", and Brave Search hides its AI summary."
else
  echo "Nothing was installed."
fi
echo "You can close this window."
