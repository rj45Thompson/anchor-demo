// The band's rules: casting seats onto characters, the loop clock, and the lights.
//   node jukebox/tests/band.test.mjs
import { suite } from "./harness.mjs";
import {
  BACKING_ENERGY, FLASH_SECONDS, PART_COLORS, PLAYER_FLOOR, STAR_COLOR,
  beatPulse, castBand, lightColor, lightFor, loopClock,
} from "../js/band.js";

const t = suite("band");

// ---- casting
{
  const { cast, unplaced } = castBand([
    { id: 1, role: "guitar", name: "Player 1" },
    { id: 2, role: "vocals", name: "Player 2" },
    { id: 3, role: "guitar", name: "Player 3" },
  ]);
  t.eq("first guitar seat plays the guitarist", cast.guitar.id, 1);
  t.eq("second guitar seat plays the bassist", cast.bass.id, 3);
  t.eq("the singing seat plays the singer", cast.singer.id, 2);
  t.eq("keys stay with the band when only two play guitar", cast.keys, null);
  t.eq("the drummer is never a seat", cast.drums, null);
  t.eq("nobody left over", unplaced.length, 0);
}
{
  const seats = [1, 2, 3, 4, 99].map((id) => ({ id, role: "guitar", name: `P${id}` }));
  const { cast, unplaced } = castBand(seats);
  t.eq("third guitar seat plays keys", cast.keys.id, 3);
  t.deep("guitar seats past the third are reported, not dropped", unplaced.map((u) => u.id), [4, 99]);
}
{
  let threw = false;
  try { castBand([{ id: 1, role: "vocals" }, { id: 2, role: "vocals" }]); } catch { threw = true; }
  t.check("two singers is refused (the machine has one microphone)", threw);
  threw = false;
  try { castBand([{ id: 1, role: "out" }]); } catch { threw = true; }
  t.check("a seat sitting out is not passed in, and is refused if it is", threw);
}
t.eq("an empty room casts nobody", Object.values(castBand([]).cast).every((v) => v === null), true);

// ---- the loop clock
{
  // 120 bpm = 0.5 s a beat. A 2.1 s clip is nearest 4 beats, so it plays at 2.1/2.0.
  const c = loopClock(0, 120, 2.1);
  t.eq("loop is the nearest whole number of beats", c.beats, 4);
  t.near("loop lasts those beats", c.loop, 2.0, 1e-9);
  t.near("speed stretches the clip onto them", c.speed, 1.05, 1e-9);
  t.near("song time 0 is the top of the clip", c.time, 0, 1e-9);
  t.near("one loop later it is the top again (no drift)", loopClock(2.0, 120, 2.1).time, 0, 1e-9);
  t.near("100 loops later still no drift", loopClock(200.0, 120, 2.1).time, 0, 1e-6);
  t.near("half a loop in is half the clip", loopClock(1.0, 120, 2.1).time, 1.05, 1e-9);
  t.near("the count-in (negative time) wraps, it does not go negative", loopClock(-0.5, 120, 2.1).time, 1.575, 1e-9);
}
t.eq("a clip shorter than half a beat still loops once a beat", loopClock(0, 60, 0.2).beats, 1);
{
  let threw = false;
  try { loopClock(0, 0, 2); } catch { threw = true; }
  t.check("a song with no tempo is refused", threw);
  threw = false;
  try { loopClock(0, 120, 0); } catch { threw = true; }
  t.check("a clip with no length is refused", threw);
}

// ---- the beat pulse
t.near("full on the beat", beatPulse(1.0, 120), 1, 1e-9);
t.check("falls away before the next beat", beatPulse(1.4, 120) < 0.1);
t.near("back to full on the next beat", beatPulse(1.5, 120), 1, 1e-9);

// ---- lights
const seat = (o = {}) => ({ combo: 0, starUntil: 0, lastVerdict: null, lastVerdictAt: -1, ...o });
t.deep("nobody on it: the backing light", lightFor(null, 3), { energy: BACKING_ENERGY, hit: 0, miss: 0, star: false });
t.near("a player at 1x burns at the player floor", lightFor(seat(), 3).energy, PLAYER_FLOOR, 1e-9);
t.near("a player at the top multiplier burns full", lightFor(seat({ combo: 30 }), 3).energy, 1, 1e-9);
t.check("combo raises the light", lightFor(seat({ combo: 10 }), 3).energy > lightFor(seat({ combo: 0 }), 3).energy);
t.deep("star power: full and gold", (({ energy, star }) => ({ energy, star }))(lightFor(seat({ starUntil: 9 }), 3)), { energy: 1, star: true });
t.eq("star power that ran out is off", lightFor(seat({ starUntil: 2 }), 3).star, false);
t.near("a hit flashes at once", lightFor(seat({ lastVerdict: "perfect", lastVerdictAt: 3 }), 3).hit, 1, 1e-9);
t.near("and is gone after the flash", lightFor(seat({ lastVerdict: "perfect", lastVerdictAt: 3 }), 3 + FLASH_SECONDS).hit, 0, 1e-9);
t.eq("a hit is not a miss", lightFor(seat({ lastVerdict: "good", lastVerdictAt: 3 }), 3.1).miss, 0);
t.check("a miss dips", lightFor(seat({ lastVerdict: "miss", lastVerdictAt: 3 }), 3.05).miss > 0.5);
t.eq("a miss is not a hit", lightFor(seat({ lastVerdict: "miss", lastVerdictAt: 3 }), 3.05).hit, 0);

t.deep("an idle light is its part's colour", lightColor("bass", lightFor(null, 0)), PART_COLORS.bass);
t.deep("star power is gold", lightColor("bass", lightFor(seat({ starUntil: 9 }), 3)), STAR_COLOR);
{
  const c = lightColor("keys", { star: false, miss: 1 });
  t.check("a full miss is red", c[0] === 1 && c[1] < 0.2 && c[2] < 0.2, JSON.stringify(c));
}
{
  let threw = false;
  try { lightColor("tuba", { star: false, miss: 0 }); } catch { threw = true; }
  t.check("an unknown part is refused", threw);
}

t.done();
