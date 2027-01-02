#!/usr/bin/env bash
# Puts one download out: a GitHub release with one file, then versions.json.
#   bash publish-download.sh <item> <version> <file>          DRY RUN: checks the file and says what it would do. Changes nothing.
#   bash publish-download.sh <item> <version> <file> --go     does it
# item: arcade-pc | suds-pc | arcade-android | dday-pc | dday-android. Needs gh, signed in, and node.
# Order: check the file, make the release as a draft, upload, make it public, download it again as a stranger and compare, only then change versions.json.
# The commit and the push of versions.json stay with you: the last lines say how.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; item="${1:?item}"; ver="${2:?version}"; file="${3:?file}"; go="${4:-}"
[[ "$go" == "" || "$go" == "--go" ]] || { echo "unknown word: $go"; exit 2; }
[[ "$ver" =~ ^[0-9]+(\.[0-9]+)+$ ]] || { echo "version looks like 0.2"; exit 2; }
case "$item" in arcade-pc) title="The Arcade for Windows $ver";; suds-pc) title="Suds & Thunder for Windows $ver";; arcade-android) title="The Arcade for Android $ver";; dday-pc) title="D-Day for Windows $ver";; dday-android) title="D-Day for Android $ver";; *) echo "unknown item: $item"; exit 2;; esac
js() { node -e 'const j=JSON.parse(process.argv[1]);process.stdout.write(String(j[process.argv[2]]))' "$1" "$2"; }
repo="$(node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(process.argv[1])).repo)' "$here/versions.json")"
node "$here/check.mjs"
echo "1. Looking at the file (this reads all of it)..."
got="$(node "$here/check.mjs" --inspect "$item" "$file")"
name="$(js "$got" file)"; bytes="$(js "$got" bytes)"; sha="$(js "$got" sha256)"; tag="$item-$ver"; day="$(date -u +%F)"
[[ "$name" == *"-$ver."* ]] || { echo "FAIL: the file is called $name, not version $ver"; exit 1; }
url="https://github.com/$repo/releases/download/$tag/$name"
notes="$title. How to install it, what it needs and what it sends: https://rj45thompson.github.io/anchor-demo/arcade/download/

$name, $bytes bytes
SHA-256 $sha"
echo "   $name  $bytes bytes  $sha"
if gh release view "$tag" --repo "$repo" >/dev/null 2>&1; then echo "FAIL: release $tag is already there. Use a new version number."; exit 1; fi
if [[ "$go" != "--go" ]]; then
  echo "DRY RUN, nothing was changed. With --go this would:"
  echo "2. make the release $tag (\"$title\") in $repo as a draft and upload $name"
  echo "3. make it public and download $url again to compare size and SHA-256"
  echo "4. write $item $ver, $day into versions.json and run check.mjs"
  tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT; cp "$here/versions.json" "$tmp/v.json"; export VERSIONS_JSON="$tmp/v.json"
  node "$here/check.mjs" --set "$item" "$ver" "$day" "$tag" "$file" || { echo "DRY RUN FAILED: --go would stop here too"; exit 1; }
  node "$here/check.mjs" --file "$item" "$file"; echo "   (tried on a copy of versions.json: fine)"; exit 0
fi
echo "2. Uploading..."; gh release create "$tag" "$file" --repo "$repo" --draft --latest=false --title "$title" --notes "$notes"
size="$(gh release view "$tag" --repo "$repo" --json assets --jq ".assets[] | select(.name==\"$name\") | .size")"
[[ "$size" == "$bytes" ]] || { echo "FAIL: GitHub holds $size bytes, not $bytes. The release is still a draft, nobody sees it."; exit 1; }
gh release edit "$tag" --repo "$repo" --draft=false
echo "3. Downloading it again as a stranger..."
live="$(curl -fsSL --retry 5 --retry-delay 5 --retry-all-errors "$url" | sha256sum | cut -d' ' -f1)"
[[ "$live" == "$sha" ]] || { gh release edit "$tag" --repo "$repo" --draft=true; echo "FAIL: the live file has SHA-256 $live. The release is a draft again."; exit 1; }
echo "4. versions.json..."; node "$here/check.mjs" --set "$item" "$ver" "$day" "$tag" "$file"; node "$here/check.mjs"
echo "DONE. Now commit and push arcade/download/versions.json. When the site has updated: node arcade/download/check.mjs --live $item"
