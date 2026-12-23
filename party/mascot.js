// Four sprouts standing in a game's picture: hop and cheer on a right answer, droop on a wrong one.
//   const m = mascots(S, [[x, y, z], ...], 2);  every frame m.tick(dt, positions?)  main.js calls m.hit(seat, 'good'|'pop'|'bad'|...) on every game event
const SPR = ['red', 'blue', 'yellow', 'green'];
export function mascots(S, spots, h = 2) {
  const list = spots.map(([x, y, z], i) => { const g = S.model('sprout-' + SPR[i], h); if (!g) return null; g.position.set(x, y, z); return { g, y0: y, ch: 0, dr: 0 }; });
  return {
    list,
    hit(seat, kind) { const m = list[seat]; if (!m) return; if (kind === 'bad' || kind === 'boom') m.dr = .9; else if (kind === 'good' || kind === 'pop' || kind === 'fin') m.ch = .9; },
    at(seat, x, y, z) { const m = list[seat]; if (m) { m.g.position.x = x; m.y0 = y; m.g.position.z = z; } },
    tick(dt) { for (const m of list) { if (!m) continue; m.ch = Math.max(0, m.ch - dt); m.dr = Math.max(0, m.dr - dt); m.g.position.y = m.y0 + (m.ch > 0 ? Math.abs(Math.sin(S.t * 16)) * .45 : 0) - (m.dr > 0 ? .15 : 0); m.g.rotation.x = m.dr > 0 ? .5 : 0; m.g.rotation.z = m.dr > 0 ? Math.sin(S.t * 30) * .12 : 0; if (m.g.play) m.g.play(m.ch > 0 ? 'cheer' : 'idle'); } },
  };
}
