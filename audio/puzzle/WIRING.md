# Wiring the puzzle sound (owner: puzzle session)
1. Pop Stack + Gem Brawl: apply `git apply C:/Users/r_jay/.claude/games-polish/audio-review/puzzle-ui-hooks.patch` (puzzle/shared/ui.js): the old tone()/Sfx is replaced by recordings; same method names. Then add `music('play')` in start() and `music('menu')` when the game is over; `music('danger')` while a board is near the top.
2. Word Wheel: in puzzle/words/main.js replace the `const S = {...}` object by `import { Words as S, music } from '../../audio/puzzle/api.js';` (same method names), remove its own synth music() and the `A()` calls, then `music('play')` in start().
3. Mute: M key and the shared au.vol/au.muted settings (Sound.setMuted(true/false)).
Sources are listed in audio/puzzle/sfx/CREDITS.md (written by make_sfx.py). Music is original, made by audio/puzzle/tools/make_music.py.
