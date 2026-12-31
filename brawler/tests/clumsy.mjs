// A clumsy newcomer against the first man of a new game: he sees everything 0.4 s late, pushes the stick roughly at the man, taps any button (two in ten miss it), hardly ever the shield.
//   node brawler/tests/clumsy.mjs [fights]      the same thumb as tests/clumsytouch.py, which uses it on the real buttons in both phone shapes
export function thumb(m, s, T, rnd) {   // m: his memory, s: what is on the screen now {x, z, held, f: {x, z, st}}; returns {stick: [x, z] or null, button, miss, hold}
  (m.log ||= []).push([T, s]); while (m.log.length > 1 && m.log[1][0] <= T - 0.4) m.log.shift(); const q = m.log[0][1], f = q.f;
  if (T > (m.moveAt ?? 0)) { m.moveAt = T + 0.25 + rnd() * 0.3; m.stop = 0.9 + rnd() * 0.7; m.wob = (rnd() - 0.5) * 0.7; m.lane = 0.3 + rnd() * 0.5; m.rest = rnd() < 0.15; }
  let stick = null, button = null; if (!f) return {stick: s.x < 20 ? [1, m.wob * 0.5] : null, button};
  const dx = f.x - q.x, dz = f.z - q.z, d = Math.sign(dx) || 1; if (!m.rest && (Math.abs(dx) > m.stop || Math.abs(dz) > m.lane)) stick = [Math.abs(dx) > m.stop ? d : d * 0.3, Math.max(-1, Math.min(1, (Math.abs(dz) > m.lane ? Math.sign(dz) * 0.8 : 0) + m.wob))];
  if (Math.abs(dx) < 2 && T > (m.tapAt ?? 0)) { m.tapAt = T + 0.32 + rnd() * 0.4; const r = rnd(), B = ['jab', 'hook', 'heavy', 'kick']; button = r < 0.76 ? m.strikes[Math.floor(rnd() * m.strikes.length)] : r < 0.84 ? 'grab' : r < 0.92 ? 'jump' : 'block'; m.hold = button === 'block' ? 0.3 + rnd() * 0.4 : 0.09; return {stick, button, miss: rnd() < 0.2, hold: m.hold}; }
  return {stick, button};
}
if (typeof process !== 'undefined' && import.meta.url.endsWith('clumsy.mjs') && /clumsy\.mjs$/.test(process.argv[1] || '')) {
  const C = await import(process.env.CORE || '../core.js'), {pathToFileURL} = await import('url'), N = +process.argv[2] || 60; let won = 0, lost = 0, idle = 0, secs = 0, left = 0, hits = 0, taps = 0;
  const fight = (seed, still) => {
    let a = seed * 7919 >>> 0; const rnd = () => (a = (a * 1664525 + 1013904223) >>> 0) / 4294967296, g = C.newGame({seed}), p = g.players[0], m = {strikes: ['jab', 'hook', 'upper', 'front', 'kick', 'heavykick'].filter((k) => C.MOVES[k])}; let hold = 0, was = null;
    for (let i = 0; i < 60 * 90; i++) {
      const T = i / 60, f = g.fighters.find((o) => o.team === 1); if (p.state === 'ko') return {won: 0, T, hp: 0}; if (f?.state === 'ko') return {won: 1, T, hp: p.hp};
      const q = {}; if (!still) { const o = i % 6 === 0 || !was ? thumb(m, {x: p.x, z: p.z, f: f && {x: f.x, z: f.z, st: f.state}}, T, rnd) : {stick: was.stick}; was = o; if (o.stick) { q.x = o.stick[0]; q.z = o.stick[1]; } if (o.button) taps++; if (o.button && !o.miss) { if (o.button === 'block') hold = T + o.hold; else if (['grab', 'jump'].includes(o.button)) q[o.button] = true; else q.move = o.button; } if (T < hold) q.block = true; }
      C.step(g, 1 / 60, [q]);
    }
    return {won: 0, T: 90, hp: p.hp, stuck: 1};
  };
  for (let s = 0; s < N; s++) { const r = fight(500 + s * 13), i = fight(500 + s * 13, true); won += r.won; lost += r.hp <= 0; secs += r.T; left += r.hp; idle += i.won || i.hp > 0 ? 1 : 0; }
  console.log(`clumsy newcomer against the first man, NORMAL: beats him ${won} of ${N}, is beaten ${lost}, ${(secs / N).toFixed(0)} s, ${(left / Math.max(1, won)).toFixed(0)} health left when he wins; standing still survives ${idle} of ${N}`);
  const ok = won >= 0.85 * N && !idle; console.log(ok ? 'ok   he wins, one who stands still does not' : 'FAIL a clumsy newcomer must beat the first man, one who stands still must not'); process.exit(ok ? 0 : 1);
}
