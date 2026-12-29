// MOVE-1: cut the creature in the opening the game offers (NOW / STRIKE) without killing it: does it still fight?
// Imports the shipped core.js. The staring beat is played with a perfectly still player; nothing in the state is set by hand.
const AD = new URL('../js/', import.meta.url).href;   // the tree this file sits in
const { Game, FLOORS } = await import(AD + 'core.js');
const DT = 1 / 60;
let opened = 0, frozen = 0, attacksAfterCut = 0, ctlOpened = 0, ctlAttacked = 0, sample = null;
function toOpening(seed, floor) {          // first still beat of a shipped floor, stood through without moving
  const b = FLOORS[floor].beats ? FLOORS[floor].beats.find((x) => x.still) : null;
  if (!b) return null;
  const g = new Game({ seed }); g.drain();
  g.plan = { beats: [{ ...b, at: 0 }, { at: 999, scare: 'none' }] };
  g.step(0.02);
  for (let t = 0; t < 30; t += DT) { g.sense(0, 0); g.step(DT); if (g.drain().some((e) => e.type === 'opening')) return g; if (g.phase === 'clear' || g.phase === 'dead') return null; }
  return null;
}
for (let floor = 0; floor < FLOORS.length; floor++) for (let seed = 1; seed <= 20; seed++) {
  let g = toOpening(seed, floor);
  if (g) {
    opened++;
    const m = g.monsters[0], r = g.slash(m.id, ['torso']);      // one swipe across the body, in the window
    if (r === 'hit') {
      const hp0 = g.hp, u0 = m.u; let ev = 0;
      for (let t = 0; t < 120; t += DT) { g.sense(0, 0); g.step(DT); for (const e of g.drain()) if (['windup', 'strike', 'bite', 'jump'].includes(e.type)) ev++; }
      if (m.state === 'opening' && g.hp === hp0) { frozen++; sample ??= { floor: floor + 1, seed, kind: m.kind, result: r, state: m.state, mode: m.mode, phase: g.phase, monsterHp: m.hp, u: [u0, m.u], heartsLost: hp0 - g.hp }; }
      attacksAfterCut += ev;
    }
  }
  g = toOpening(seed, floor);              // control: the same beat, no cut
  if (g) { ctlOpened++; const hp0 = g.hp; for (let t = 0; t < 120 && g.hp === hp0; t += DT) { g.sense(0, 0); g.step(DT); } if (g.hp < hp0) ctlAttacked++; }
}
console.log('control (opening not used):', ctlAttacked + '/' + ctlOpened, 'came for the player and took a heart');
console.log(frozen ? 'FAIL' : 'PASS', 'one body cut in the opening:', frozen + '/' + opened, 'creatures then stood still for 120 s and never attacked; attack events', attacksAfterCut);
console.log(JSON.stringify(sample));
