#!/usr/bin/env bash
# Ship what is in jukebox/ to the live site, and prove it got there.
#   bash jukebox/tests/ship.sh "commit message"      commit jukebox/, rebase on origin/main, push, wait for every
#                                                    changed file the site serves to match the repo
#   bash jukebox/tests/ship.sh --verify file ...     only check that these repo paths match the live site now
# Run tests/tick.sh first; this does not test anything. The phone guitar's files also need the relay deployed.
cd "$(dirname "$0")/../.." || exit 2
export GIT_EXEC_PATH=/mingw64/libexec/git-core
SITE=https://rj45thompson.github.io/anchor-demo
same() {
  local live repo
  live=$(curl -s -m 20 "$SITE/$1?v=$RANDOM$RANDOM" | tr -d '\r' | md5sum | cut -c1-32)
  repo=$(git show "HEAD:$1" | tr -d '\r' | md5sum | cut -c1-32)
  [ "$live" = "$repo" ]
}
if [ "$1" = "--verify" ]; then
  shift; bad=0
  for f in "$@"; do if same "$f"; then echo "live  $f"; else echo "STALE $f"; bad=1; fi; done
  exit $bad
fi
[ -n "$1" ] || { echo "usage: ship.sh \"commit message\""; exit 2; }
git add jukebox
git diff --cached --quiet || git commit -q -m "$1" || exit 1
pushed=""
for try in 1 2 3 4 5; do            # other games push to the same branch: a refused push is rebased and tried again
  git fetch -q origin main && git rebase -q origin/main || { echo "rebase failed: nothing pushed"; exit 1; }
  files=$(git diff --name-only origin/main HEAD -- jukebox | grep -v -E '^jukebox/(tests/|POLISH\.md)' || true)
  [ -n "$(git log --oneline origin/main..HEAD)" ] || { echo "nothing to ship"; exit 0; }
  git push -q origin HEAD:main 2>/dev/null && { pushed=1; break; }
  sleep $((try * 6))
done
[ -n "$pushed" ] || { echo "push refused five times"; exit 1; }
echo "pushed $(git log --oneline -1)"
[ -n "$files" ] || { echo "no files the site serves changed"; exit 0; }
for i in $(seq 1 36); do
  stale=""
  for f in $files; do same "$f" || stale="$stale $f"; done
  [ -z "$stale" ] && { echo "live after ~$((i*10))s:"; echo "$files" | sed 's/^/  /'; exit 0; }
  sleep 10
done
echo "PUSHED BUT NOT LIVE after 6 minutes:$stale"
exit 1
