#!/usr/bin/env bash
# usage: ship.sh "commit message"   (commits dday/, pushes to main, waits until the live files match)
set -u
cd D:/code/anchor-demo-loop-dday
G="env -u GIT_EXEC_PATH git"
node dday/dday.test.mjs > /dev/null || { echo "RED rules test, not shipping"; exit 1; }
$G add dday && $G commit -qm "$1" || exit 1
# other games push to main all day: a lost race is rebased and tried again
ok=""
for t in 1 2 3 4 5 6; do
  $G fetch -q origin && $G rebase origin/main || exit 1
  $G push origin HEAD:main && { ok=1; break; }
  sleep $((t * 3))
done
[ -n "$ok" ] || { echo "push refused six times"; exit 1; }
echo "pushed $($G log -1 --format=%h)"
for i in $(seq 36); do
  bad=""
  for f in $($G ls-files dday | grep -vE '\.md$|/\.'); do
    a=$(curl -s -H "Accept-Encoding: identity" "https://rj45thompson.github.io/anchor-demo/$f?v=$RANDOM" | wc -c)
    [ "$a" -eq "$($G cat-file -s HEAD:$f)" ] || { bad="$f"; break; }
  done
  [ -z "$bad" ] && { echo "LIVE: every game file matches"; exit 0; }
  sleep 15
done
echo "NOT LIVE YET: $bad differs"; exit 2
