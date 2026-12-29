# core1 review 12-28 (arcade, minebot, bomber, undertow) - by reading, nothing run in a browser
1. HIGH arcade/fit.js:24 | an inline module page (arcade/play.html) whose import got one 503 stayed black: the retry only looked at scripts with a src | FIXED locally 907c7f0d
2. HIGH bomber/main.js:247-249 | blast/flame/fuse before art/vfx-*.webp loaded cloned an empty picture, frame could fail | FIXED f47e0fe8 (no effect until loaded); browser test bomber/tests/late_vfx.browser.mjs written, NOT run
3. MED bomber/main.js:815 (frame) and undertow/index.html:344 (frame) | rAF asked for last: one throw froze the game for good | FIXED 0c85d6ce + undertow commit
4. MED minebot/audio.js:4,19 + index.html:195,196,569 | blocked localStorage threw at module load / on save / on result screen | FIXED ccd26e4c
5. MED bomber/main.js:19-21 | top-level await renderer.init() has no catch; adapter present but device fails = blank page. Fix needs a fresh canvas with forceWebGL | not fixed
6. MED arcade/overlay.js:60,57-58 | put() runs every 150 ms (bar shown) and every 700 ms (bar away) and calls arcFit.spot on the GAME's document: querySelectorAll + up to 4000 text rects = forced layout during play on phones. Fix: skip when the game's DOM did not change (expose a version from the game's own arcFit) | not fixed
7. LOW arcade/fit.js:~340,~360 | setInterval(put,700) / setInterval(settle,1500) never cleared; cheap when nothing changed | not fixed
8. LOW bomber/main.js:441-463 | thumbstick `id` is freed only by pointerup/cancel/lostcapture/blur; an app switch that fires none leaves the stick dead | not fixed
