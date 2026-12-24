# core/sound: what the shared mixer must do
1. ONE graph, ONE context per page: sources -> buses (sfx / music / amb / voice) with ducking -> compressor + brick-wall limiter (-2 dB ceiling; a plain
   DynamicsCompressor overshoots without lookahead) -> ONE LAST KNOB (mute + user volume, set by .value directly, cancelScheduledValues first, also while
   suspended) -> a built-in AnalyserNode meter -> destination. Nothing else may connect to destination (D-Day had two contexts and a headset graph apart
   from the mixer: that is why its mute was hard to prove).
2. Media elements go through createMediaElementSource into a bus (the tap carries the element's own volume; calibrated -24.04 dB for .25), otherwise
   element music escapes mute/duck/limit.
3. Meter API: sound.meter() returns {rms, peak} of samples rendered AFTER now (compare context.currentTime so a suspended analyser's stale buffer cannot
   lie); window.__snd cue counters {name: n} and the last 50 cues with performance.now(): proofs read these instead of patching connect.
4. Mute = one shared key (au.muted, plus storage event); the speaker button component reads/writes it (arcade/mutebtn.js already does); instant silence on the
   last knob, loops fade out within 0.3 s, resume only if not muted.
5. Visibility: suspend on hide, resume on show if unmuted and unlocked; first-tap unlock for iPhone; stop scheduling new sources while hidden (no burst on return).
6. Level policy built in: per-game trimDb, target -26 LUFS play level (+-3), peak <= -3 dB at the knob.
7. Takes: shuffled bag (never the same take twice in a row), +-5 % pitch, per-event max voices and min gap, seamless loops with crossfade.
8. Offline render: sound.renderOffline(eventNames, seconds) to a WAV for trailers and tests.
9. Mixer self-test in core: play a 1 kHz tone through every bus, assert -120 dB after the knob when muted, in CI.
Also from my inventory (CORE_INVENTORY.md): voice limiting and buses and download retry (Tidewall), classes with trim and ducking (Void Titan), 3D `at`, loops with fade,
suspend, probe (audio/sound.js, the base).
