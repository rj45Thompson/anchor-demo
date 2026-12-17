#!/usr/bin/env bash
# Everything a Juke Box change must pass before it goes live, in one command. Exits non-zero if anything is red.
#   PW=<folder with node_modules/playwright-core> bash jukebox/tests/tick.sh
# A browser test that fails once is run once more: two reds in a row is red (a single dropped tap on a busy
# machine is not), and the first failure is still printed so a flaky check gets noticed.
cd "$(dirname "$0")/../.." || exit 2
red=0
# The browser tests time a rhythm game, so a pinned CPU makes them red whatever the code does. Wait for room (up to
# 10 minutes, under 60%) before each one; if it never comes, say so, so a red is read for what it is.
quiet() {
  command -v powershell.exe >/dev/null || return 0
  local load i calm=0
  for i in $(seq 1 60); do
    load=$(powershell.exe -NoProfile -Command "[int](Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average" 2>/dev/null | tr -d '\r')
    [ -z "$load" ] && return 0
    if [ "$load" -lt 60 ]; then calm=$((calm + 1)); else calm=0; fi
    [ "$calm" -ge 3 ] && return 0             # three readings in a row: a momentary dip is not room
    [ "$i" = 1 ] && [ "$calm" = 0 ] && echo "-- CPU at ${load}%, waiting for it to stay under 60%"
    sleep 10
  done
  echo "-- CPU still at ${load}% after 10 minutes: a red timing check below may be the machine"
}
for f in jukebox/tests/*.test.mjs; do
  out=$(node "$f" 2>&1)
  echo "$out" | tail -1 | grep -q " 0 failed" || { echo "RED $f"; echo "$out" | grep FAIL; red=1; }
done
echo "unit suites done"
for t in "game.browser.mjs" "menu.browser.mjs" "guitarpad.browser.mjs 30" "couch.browser.mjs 30" "join.browser.mjs" "rejoin.browser.mjs"; do
  for try in 1 2; do
    quiet
    out=$(timeout 300 node jukebox/tests/$t 2>&1)
    echo "$out" | grep -E "FAIL|: [0-9]+ checks, "
    if echo "$out" | grep -q " 0 failed\."; then break; fi
    if [ "$try" = 2 ]; then echo "RED $t"; red=1; else echo "-- $t failed once, running it again"; fi
  done
done
[ "$red" = 0 ] && echo "ALL GREEN" || echo "NOT GREEN"
exit $red
