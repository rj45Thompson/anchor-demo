# Sand wall (working name): box test, no game yet
A wall comes with a hole in it, your body has to fit. `rules.js` has no page in it; `box.html` shows boxes only; linked nowhere.
- Only arm angles and the lean decide, so size does not matter. Each limb has room (upper arm 32 degrees, forearm 36, lean 9); above 118 degrees more, for stiff shoulders.
- `fair(pose)` makes any seen pose into a hole everybody can fit: it is tried on an adult, a child, a sitting and a stiff-shouldered body (`BODIES`); what is too hard is moved or widened, never refused; hands stay off the face and half a shoulder width apart.
- A limb unseen for under 0.5 s keeps its place; longer, the wall waits once; then it does not count.
- Test: `node sandwall/rules.test.mjs`. **Its people are made up**, also the rough ones (joints put wrong, phone askew, arms coming forward). That proves the sums, not the camera: whether a real person in evening light, in a wide jumper, is judged rightly is NOT known. That is what `box.html` is for: a watcher says after each wall if the call was right; 90 of 100 is the bar.
- `box.html`: camera or touch (drag both hands and the head), `?round=2` two holes, `?n=2` two people by touch, `?fake` made-up people. Nothing is sent; COPY gives one line of numbers.
