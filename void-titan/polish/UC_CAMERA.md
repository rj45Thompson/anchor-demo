# UC-SBF27: The camera frames the fight

Owner, 12-11: the camera should pan like a platform fighter. That names a GENRE, not a game: no other game's code, numbers or
look are copied. In the genre the camera frames every fighter: it pans to the group's centre, zooms out as they spread apart
or someone flies high, zooms in when they close up, and stays smooth with no jitter. It leads a little in the direction of
motion and keeps a margin so nobody touches the screen edge. Jumps are also getting about 1.6x longer (branch h-pace2), so
the camera must follow tall arcs.

**Actor:** a player watching a fight (boss fight or team versus), on a desktop or a phone.
**Goal:** every fighter that matters is on screen, readable, with the frame moving calmly.

## Main steps

1. **Boss fight.** The frame holds every live hero AND the boss's readable body (its head, where the eyes and lasers are)
   and its active attack area (the telegraph line, the beam, the nova side, the boss's floor zones). The boss is huge: the
   camera never zooms so far in that a telegraph falls off screen. The camera pans to the heroes' weighted centre and zooms
   to fit, with a margin (12 % of the screen on each side; more at the top for the boss bar, more at the sides on a phone for
   the controls).
   *Outcome:* all heroes, the head and every live telegraph project inside the margins.
2. **A hero jumps high or is knocked far.** The camera rises and zooms out smoothly to keep them in, then settles back.
   Smoothing is critically damped (no overshoot). Zooming out is faster than zooming in, so nobody is lost off screen; if the
   smoothing ever lags, a hard edge (a small inner margin) pushes the camera so the hero still stays in.
   *Outcome:* the camera height and distance rise and fall without crossing their target.
3. **Team versus (S.vs).** The frame holds every live fighter. Downed-and-gone or ringed-out fighters leave it. The frame
   never shows past the blast zones: it is clamped to the stage bounds (bx, bt, bb).
   *Outcome:* the frame's edges stay inside the blast zones.
4. **Cinematics.** Intros, the boss death (kill cam), supers and banners keep their own cameras (cinema.js `cin`). They are
   blended on top of the dynamic frame, so the hand-over and the take-back are smooth.
   *Outcome:* the cinematic poses start from and return to the dynamic pose with no snap.
5. **Phone** (touch, small or portrait screens). The same behaviour within the existing fov limits (view.js resize sets the
   fov; the dynamic camera moves the camera, never the fov). The HUD and controls must not cover a framed fighter: the side
   padding (setSidePad) widens the side margin on touch screens.
   *Outcome:* no framed fighter under the stick or the buttons.

## Alternates

- **1a. A single hero:** a gentle follow with a minimum zoom (the camera does not come as close as it does for a pair), so the
  screen does not swim.
- **1b. Options > Camera: Dynamic / Fixed** (default Dynamic). Fixed is the old camera exactly. Stored in the save
  (`save.data.settings.camera`, save.js); the row is drawn by menus.js.
- **2a. Motion sickness:** the pan speed and the zoom rate are capped.

## Where it lives

- `void-titan/camera.js`: the pure framing maths (fit, margins, bounds clamp, critically damped spring, the rig). Tested in
  node by `void-titan/camera.test.mjs`.
- `void-titan/cinema.js` `frame()`: asks the rig for the base pose instead of the old fixed one; cinematics blend on top.
- `void-titan/view.js`: hands the side padding to the director.
- `void-titan/menus.js` + `index.html`: the Camera row.
- `void-titan/polish/tools/shot_camera.py`: frame strips, jitter (second difference of the camera position) and frame time.

Code comments map to steps as `// UC-SBF27 2`.
