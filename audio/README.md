# Sound for the games

Named sound events with several professional takes each. No hand-generated sound: no oscillators, no noise bursts.
Working example: `severance/` (`js/audio.js`, `tools/sfx_recipe.py`, `sfx/`).

## 1. Find the sounds

```
py C:/Users/r_jay/.claude/games-polish/asset-index/find.py wet flesh slash --kind audio --usable
py .../find.py footsteps concrete --kind audio --len -1          shorter than 1 s
py .../find.py eerie ambience --kind audio --len 20-             20 s or longer
py .../find.py propeller engine --kind audio --remote            also the free Sonniss files not downloaded yet
```

Every hit shows its length and whether it may ship in this public repo. Only use rows marked `OK` (see `CREDITS.md`).

## 2. Cut them into takes

Copy `severance/tools/sfx_recipe.py` to `<game>/tools/`, list your sources and events, then:

```
py -3 audio/tools/make_sfx.py <game>/tools/sfx_recipe.py <game>/sfx
```

You get trimmed, loudness-matched mono MP3s, `sfx.json`, and a `CREDITS.md` naming the source of every file.
Aim for 4 to 8 takes for anything heard often (steps, hits, shots), 2 to 4 for the rest.
A long recording with many hits in it gives you many takes: cut each hit by start and length.

## 3. Play them

```js
import { Sound } from '../audio/sound.js';
const snd = new Sound(new URL('./sfx/', import.meta.url));   // loads now, unlocks itself on the first touch or key

snd.play('cut');                                   // a random take, never the same twice running, pitch and volume vary
snd.play('monster.die', { at: [x, y, z] });        // 3D; call snd.listen(camera) each frame (three.js camera)
snd.play('door', { delay: 0.3, gain: 0.6 });
snd.loop('room', 'room.calm');                     // ambience; loops by crossfading into itself
snd.loop('room', 'room.fight', { fade: 1.2 });     // crossfade to another; null fades it out
snd.duck('amb', 0.15, 3);                          // hold the ambience down for 3 s
snd.setEnabled(false);  snd.suspend(true);         // sound option, pause menu
snd.probe();                                       // for tests: loaded, failed, fired counts, output level
```

Event options, set in the recipe and written to `sfx.json`: `gain`, `pitch` (0.05 = up to 5% either way),
`vol` (dB either way, default 1.5), `bus` (`sfx`, `voice`, `amb`), `verb` (reverb send), `max` (at once), `loop`.

## 4. Prove it

In headless Chrome: every file decodes, one touch unlocks, and each thing that should make a sound raises its count in
`probe().fired`. `severance/tests/audio.browser.mjs` is the pattern. That proves it plays. It does not prove it sounds
good: say so until a person has listened.
