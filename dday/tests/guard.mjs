// The guard ship's raid flown by people made of numbers: how many of the eight ships come home?   node dday/tests/guard.mjs [good|average|child|weak|none|all] [runs] [phone|side|pc]
const R = await import('../js/rules.js'), Q = await import('../js/guard.js'); const {PEOPLE, person} = await import('./average.mjs'), {EASY} = await import('../js/jam.js');
if (process.env.BITE) for (const a of Q.ATTACKS) a.bite *= +process.env.BITE;   // trying a balance
if (process.env.HP) for (const a of Q.ATTACKS) a.hp *= +process.env.HP;
PEOPLE.child = {see: 1.3, turn: 0.85, err: 5.5, swap: 4, clear: 8, open: 0.16, arrow: 1};
// hold: he never lets go of the trigger while there is somebody to shoot at (the people above fire in bursts). clear: seconds to clear a jam, whoever he is (Infinity: never finds out how, so the crew does it)
export function fly(who, seed, {small = true, held = 1, watch = null, hold = false, clear = null} = {}) {
  const dt = 1 / 60, m = person(PEOPLE[who], seed), b = Q.newGuard(seed), r = R.makeRandom(seed + 5), guns = Object.fromEntries(R.ORDER.map((k) => [k, R.newGun(R.STATIONS[k].ammo)])), size = (d) => R.drawnSize(d, small, held);
  const out = {fired: 0, hit: 0, saved: 0, lost: 0, driven: 0, fights: [], homes: 0, secs: 0, blind: 0, warned: []};
  let st = 'top', aim = {az: 0, el: 0.3}, look = null, seen = 0, wa = 0, we = 0, ta = 0, te = 0, shots = [], burst = 0, t = 0, cant = 0, move = 0, jam = 0;
  for (; b.phase === 'run' && t < 900; t += dt) {
    const d0 = b.damage, ev = Q.stepGuard(b, dt); R.poseSquad(b.squad, dt); watch?.(b, ev, t, b.damage - d0);
    for (const e of ev) { if (e.type === 'saved') out.saved++; if (e.type === 'shiplost') out.lost++; if (e.type === 'driven') out.driven++; if (e.type === 'dive') { const l = Q.lookAt(b); if (m) { st = l.gun; aim = R.clampAim(R.STATIONS[st], l.az, l.el); } } }
    if (b.guard.stage === 'end' && b.guard.t <= dt) out.fights.push(b.guard.fightT);
    if (!m) continue;
    for (const k of R.ORDER) if (b.guard.stage === 'calm') guns[k].ammo = R.STATIONS[k].ammo;
    const g = guns[st], S = R.STATIONS[st], off = (e) => { const l = Math.hypot(...e.p), a = Math.atan2(e.p[0], -e.p[2]), el = Math.asin(e.p[1] / l); return {l, a, el, n: Math.hypot(R.wrap(a - aim.az), el - aim.el)}; };
    const live = b.guard.stage === 'fight' ? b.enemies.filter((e) => e.state !== 'down' && !e.leave).map((e) => ({e, ...off(e)})).map((x) => ({...x, k: x.l / 300 + x.n * 2 - (x.e.prey === null ? m.arrow : 0) - (x.e.id === look ? 0.8 : 0)})).sort((x, y) => x.k - y.k) : [], x = live[0];
    if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) { ta = (r() + r() - 1) * m.err * R.D2R * 1.6; te = (r() + r() - 1) * m.err * R.D2R * 1.6; }
    wa += (ta - wa) * 3 * dt; we += (te - we) * 3 * dt; burst = (burst + dt) % 2.4; move -= dt; let fire = false;
    if (g.locked) out.jammed = (out.jammed || 0) + dt;
    if (g.locked && (jam += dt) > Math.min(clear ?? m.see + 1.5 + EASY.hold, EASY.crew)) { R.clearJam(g); g.heat = Math.min(g.heat, EASY.left); jam = 0; out.jams = (out.jams || 0) + 1; }
    if (x) {
      if (x.e.id !== look) { look = x.e.id; seen = 0; } seen += dt;
      const q = x.e.p.map((c, i) => c + x.e.v[i] * x.l / R.GUN.speed * 0.75), az = Math.atan2(q[0], -q[2]), el = Math.atan2(q[1], Math.hypot(q[0], q[2])), can = R.clampAim(S, az, el), short = Math.hypot(R.wrap(can.az - az), can.el - el) > 0.05 || g.ammo <= 0;
      cant = short ? cant + dt : 0; if (short) out.blind += dt;
      if (cant > m.swap) { const to = R.ORDER.find((k) => { const c = R.clampAim(R.STATIONS[k], az, el); return k !== st && guns[k].ammo > 0 && Math.hypot(R.wrap(c.az - az), c.el - el) < 0.05; }); if (to) { st = to; aim = {az: R.STATIONS[to].home[0], el: R.STATIONS[to].home[1]}; move = 0.7; jam = 0; } cant = 0; }
      else if (seen > m.see && move <= 0) {
        const da = R.wrap(can.az + wa - aim.az), de = can.el + we - aim.el, k = 1 - Math.exp(-6 * dt), top = m.turn * dt;
        aim = R.clampAim(S, aim.az + R.clamp(da * k, -top, top), aim.el + R.clamp(de * k, -top, top));
        fire = x.l < 750 && burst < 1.4 && Math.hypot(R.wrap(az - aim.az), el - aim.el) < m.open;
      }
    }
    if (hold) fire = live.length > 0;
    const n = R.stepGun(guns[st], fire, dt, R.guardGun(b.t));
    for (let i = 0; i < n * 2; i++) { shots.push({p: [0, 0, 0], dir: R.dirOf(aim.az, aim.el).map((c) => c + (r() - .5) * .011), l: 1.6}); out.fired++; }
    shots = shots.filter((s) => { const a = s.p, c = a.map((q, i) => q + s.dir[i] * R.GUN.speed * dt); s.p = c; s.l -= dt; if (s.l <= 0) return false; if (!R.strike(b, a, c, size)) return true; out.hit++; return false; });
  }
  return {...out, homes: Q.home(b), secs: t, kills: b.kills, damage: b.damage, b};
}
if (process.argv[1]?.endsWith('guard.mjs')) {
  const [who = 'all', runs = 200, form = 'phone'] = process.argv.slice(2);
  for (const w of who === 'all' ? ['good', 'average', 'child', 'weak', 'none'] : [who]) {
    const all = Array.from({length: +runs}, (_, i) => fly(w, 1000 + i * 17, {small: form !== 'pc', held: form === 'side' ? R.SIDEWAYS : 1})), mean = (f) => all.reduce((n, x) => n + f(x), 0) / all.length, F = [0, 1, 2, 3, 4, 5].map((k) => mean((x) => x.fights[k] ?? 0).toFixed(0));
    console.log(`${form} ${w.padEnd(8)} home ${mean((x) => x.homes).toFixed(1)} of 8 | saved ${mean((x) => x.saved).toFixed(1)} | shot down ${mean((x) => x.kills).toFixed(1)} | hit ${(mean((x) => x.hit) / Math.max(1, mean((x) => x.fired)) * 100).toFixed(0)} % | driven off ${mean((x) => x.driven).toFixed(2)} | fights ${F.join(' ')} s | raid ${mean((x) => x.secs).toFixed(0)} s | gun cannot reach ${mean((x) => x.blind).toFixed(0)} s | spread ${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => all.filter((x) => x.homes === k).length).join(' ')}`);
  }
}
