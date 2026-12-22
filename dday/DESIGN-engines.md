# Damage stages and engine failure (written from general knowledge of the genre, not from a fresh web search)

**Prior art.** Flight sims (IL-2, DCS, MSFS) make engine failure a drill: the engine coughs, the pilot has a short checklist, and a late or wrong
action loses the engine. Bomber games (B-17: The Mighty 8th, Memphis Belle-era films) use crew calls: "number three is streaming oil", "lost
engine two", "feather it". Gunner-only games rarely give the gunner anything to do about it. Our take: the gunner's job is the guns, so the drill
is one beat (a needle, one key) that never takes the sight away for more than a couple of seconds, and with the option off the ship deals with it
by herself.

**Stages.** Damage 0-33 is stage 1 (hits and calls), 33-66 stage 2 (engines malfunction, she flies slower), 66+ stage 3 (lost engines burn, one
more bad stretch and she is gone).

**Balance.** A firing fighter fires a burst every 0.3 s and each lands with chance 0.42, so damage comes in jolts at about 0.55 a second, under
the old steady 0.8: not every bullet hits.

**Engine state machine** (rules.js `stepEngines`, `restartEngine`): ok -> mal (at damage 28/46/62/78 for engines one to four; call "Engine N
malfunction, attempting restart.") -> ok (restart took, a little damage shaken off, call "Engine N is running again.") or out (call "Lost
engine N, emergency!"). An engine that has been restarted does not malfunction again. A lost engine costs 12 knots, a failing one 4.

**Restart drill** (`js/restart.js`, behind the option: `?restart`, or T in play, remembered). A needle sweeps a gauge; R, or a tap on the gauge,
stops it; inside the green (with 3% slack) the engine catches. Nothing pressed for 9 s loses it. With the option off a malfunction resolves by
itself after 7 s with a 45% restart chance.
