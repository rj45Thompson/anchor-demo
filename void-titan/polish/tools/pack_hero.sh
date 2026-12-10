#!/usr/bin/env bash
# Pack a Meshy rigged+animated download into the game (UC-SBF10 recipe step 6): newest *_animate.glb in Downloads -> heroes/<name>.meshy.glb
# usage: pack_hero.sh <name> <downloaded-file>   (the file name carries Meshy's model name: check it is the hero you mean)   prints the clip names for the HERO_ART entry
set -euo pipefail
name="$1"; src="${2:?give the exact downloaded file: a blocked download can land minutes later under another hero}"
[ -f "$src" ] || { echo "no such file: $src" >&2; exit 2; }
echo "packing $(basename "$src") as $name"
mkdir -p /d/_meshy_heroes; raw="/d/_meshy_heroes/${name}_raw.glb"; mv "$src" "$raw"
out="$(dirname "$0")/../../heroes/${name}.meshy.glb"
npx -y @gltf-transform/cli@4 optimize "$raw" "$out" --compress meshopt --texture-compress webp --texture-size 1024 2>&1 | tail -1
npx -y @gltf-transform/cli@4 inspect "$out" 2>/dev/null | sed 's/\x1b\[[0-9;]*m//g' | awk '/ANIMATIONS/{a=1} a&&/^│ [0-9]/{print $4}'
