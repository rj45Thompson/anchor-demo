#!/usr/bin/env bash
# Everything a Juke Box change must pass before it goes live, in one command. Exits non-zero if anything is red.
#   PW=<folder with node_modules/playwright-core> bash jukebox/tests/tick.sh
# A browser test that fails once is run once more: two reds in a row is red (a single dropped tap on a busy
# machine is not), and the first failure is still printed so a flaky check gets noticed.
cd "$(dirname "$0")/../.." || exit 2
red=0
for f in jukebox/tests/*.test.mjs; do
  out=$(node "$f" 2>&1)
  echo "$out" | tail -1 | grep -q " 0 failed" || { echo "RED $f"; echo "$out" | grep FAIL; red=1; }
done
echo "unit suites done"
for t in "guitarpad.browser.mjs 30" "couch.browser.mjs 30" "join.browser.mjs" "rejoin.browser.mjs"; do
  for try in 1 2; do
    out=$(timeout 300 node jukebox/tests/$t 2>&1)
    echo "$out" | grep -E "FAIL|: [0-9]+ checks, "
    if echo "$out" | grep -q " 0 failed\."; then break; fi
    if [ "$try" = 2 ]; then echo "RED $t"; red=1; else echo "-- $t failed once, running it again"; fi
  done
done
[ "$red" = 0 ] && echo "ALL GREEN" || echo "NOT GREEN"
exit $red
