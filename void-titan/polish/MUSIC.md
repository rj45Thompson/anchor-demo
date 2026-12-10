# Music (h-sound music) - procedural, nothing to license, nobody has listened

`void-titan/music.js`: a step sequencer playing Web Audio oscillators and filtered noise. There are no recordings and no third-party tracks; the
scales, tempos, chord orders and note patterns are authored for this game. Licence record: none needed (no source material).

| stage (boss) | key | scale | tempo | lead |
|---|---|---|---|---|
| champion | A (root MIDI 57) | natural minor | 112 bpm | sawtooth |
| knight | D | dorian | 100 | square |
| seraph | F | lydian | 92 | triangle |
| sovereign | E | phrygian | 104 | sawtooth |
| vharaxis | C | harmonic minor | 124 | square |
| colossus | G (low) | natural minor | 96 | sawtooth |

Intensity 0..1 (view: boss phase 1 = .35, 2 = .65, 3 = 1; the boss rising = .12; paused = .04) fades layers in: pad always, bass from .12, lead from .28,
kick and hats from .40, snare from .58, a 16th-note arpeggio from .66; tempo rises up to 12 %. Every priority-1 or -2 sound ducks the bed
(x0.7 / x0.35, back over 0.9 s); it follows the Settings > Sound flag; it fades out over 1.2 s when the fight ends (2.5 s when the boss dies).

LISTEN NOTE (from the score, NOT heard): a slow detuned-triangle pad on the bar's chord, a plucky filtered-saw bass on the off-beats, a sparse lead
picking chord and neighbour tones, then a four-on-the-floor kick with hats and a backbeat snare, then a fast square arpeggio on top. Phase 1 should
read as a moody bed with a pulse, phase 3 as the same tune faster, drummed and arpeggiated. The Sound test (Settings > Sound test, or `?soundtest`)
plays every stage at low / mid / full intensity so a person can hear it.

Proof: `py void-titan/polish/tools/music_probe.py` (audio graph shows the music node and its 7 layers; intensity .35 -> .65 -> 1 over the phases; the music
bus reads -24.8 dBFS RMS, and -114 dBFS with mute on) and `py void-titan/polish/tools/sfx_mix.py table` (loudest stage -25.8 LUFS-M at full intensity, 10.3 LU under the voices).
