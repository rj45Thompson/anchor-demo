// A person on a phone flies the whole raid, from the rules alone: how many see the ending? He notices a new fighter late, turns no faster than a thumb does, wobbles, changes guns when one
// cannot reach, overheats and has to clear the jam, and has the game's own rounds, heat, ammunition, sky and clock.
// node dday/tests/average.mjs [average|weak|none|good|all] [runs] [phone|side|pc]     RULES=file:///... measures another version
const R = await import(process.env.RULES || '../js/rules.js');
// see: seconds before he goes for a new fighter; turn: radians a second; err: degrees his aim wanders; swap: seconds to think of another gun; clear: seconds to clear a jam; open: how far off the sight he still fires;
// arrow: how much rather he goes for the attacker the arrow points at than for a fighter in front of him (ARROW=0: the old arrow, which pointed at whoever was nearest)
export const PEOPLE = {
  good: {see: 0.5, turn: 1.6, err: 2, swap: 1, clear: 4, open: 0.08, arrow: 2},
  average: {see: 0.9, turn: 1.1, err: 4, swap: 2, clear: 6, open: 0.12, arrow: 1.5},
  weak: {see: 1.6, turn: 0.7, err: 7, swap: 5, clear: 10, open: 0.2, arrow: 0.8},
  none: null,
};
// no two people are alike: each raid draws somebody around the group's middle, two in three within a factor of 1.4
export function person(m, seed) {
  if (!m) return null;
  const r = R.makeRandom(seed * 7 + 3), k = Math.exp(0.35 * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r()));
  return {...m, see: m.see * k, turn: m.turn / k, err: m.err * k, swap: m.swap * k, clear: m.clear * k, arrow: m.arrow / k};
}
export function raid(who, seed, {small = true, held = 1, from = null, keep = null} = {}) {
  const dt = 1 / 60, m = person(PEOPLE[who], seed), b = from ? from.b : R.newBattle(seed), r = R.makeRandom(seed + 5), guns = Object.fromEntries(R.ORDER.map((k) => [k, R.newGun(R.STATIONS[k].ammo)]));
  const size = R.drawnSize ? (d) => R.drawnSize(d, small, held) : undefined, out = {fired: 0, hit: 0, flak: 0, wave: 0, lone: 0, secs: 0, saves: 0, mended: 0};
  let st = 'top', aim = {az: 0, el: 0.37}, look = null, seen = 0, wa = 0, we = 0, ta = 0, te = 0, shots = [], burst = 0, t = 0, cant = 0, move = 0, jam = 0, save = keep;
  for (; b.phase === 'run' && t < 600; t += dt) {
    const d0 = b.damage, lone = b.enemies.filter((e) => e.firing).every((e) => e.lone), ev = R.stepBattle(b, dt), up = b.damage - d0;
    if (up > 0) { if (ev.some((e) => e.type === 'flak' && e.near)) out.flak += up; else if (lone) out.lone += up; else out.wave += up; } else out.mended -= up;
    if (R.saveRaid && b.phase === "run" && ev.some((e) => e.type === 'wave')) save = R.saveRaid(b);
    R.stepLull(b, dt); R.stepSky(b, dt, {...aim, half: small ? 0.75 : 0.74});
    if (!m) continue;
    const g = guns[st], S = R.STATIONS[st], off = (e) => { const l = Math.hypot(...e.p), a = Math.atan2(e.p[0], -e.p[2]), el = Math.asin(e.p[1] / l); return {l, a, el, n: Math.hypot(R.wrap(a - aim.az), el - aim.el)}; };
    // he goes for what is near and near his sight, and only turns right round when nothing else is close
    const live = b.enemies.filter((e) => e.state !== 'down').map((e) => ({e, ...off(e)})).filter((x) => x.l < 1100).map((x) => ({...x, k: x.l / 300 + x.n * 2 - (x.e.lone || process.env.ARROW === '0' ? 0 : m.arrow * 2) - (x.e.id === look ? 0.8 : 0)})).sort((x, y) => x.k - y.k), x = live[0];
    if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) { ta = (r() + r() - 1) * m.err * R.D2R * 1.6; te = (r() + r() - 1) * m.err * R.D2R * 1.6; }
    wa += (ta - wa) * 3 * dt; we += (te - we) * 3 * dt; burst = (burst + dt) % 2.4; move -= dt; let fire = false;
    if (g.locked && (jam += dt) > m.clear) { R.clearJam(g); jam = 0; }
    if (x) {
      if (x.e.id !== look) { look = x.e.id; seen = 0; } seen += dt;
      const q = x.e.p.map((c, i) => c + x.e.v[i] * x.l / R.GUN.speed * 0.75), az = Math.atan2(q[0], -q[2]), el = Math.atan2(q[1], Math.hypot(q[0], q[2])), can = R.clampAim(S, az, el), short = Math.hypot(R.wrap(can.az - az), can.el - el) > 0.05 || g.ammo <= 0;
      cant = short ? cant + dt : 0;
      if (cant > m.swap) { const to = R.ORDER.find((k) => { const c = R.clampAim(R.STATIONS[k], az, el); return k !== st && guns[k].ammo > 0 && Math.hypot(R.wrap(c.az - az), c.el - el) < 0.05; }); if (to) { st = to; aim = {az: R.STATIONS[to].home[0], el: R.STATIONS[to].home[1]}; move = 0.7; jam = 0; } cant = 0; }
      else if (seen > m.see && move <= 0) {
        const da = R.wrap(can.az + wa - aim.az), de = can.el + we - aim.el, k = 1 - Math.exp(-6 * dt), top = m.turn * dt;
        aim = R.clampAim(S, aim.az + R.clamp(da * k, -top, top), aim.el + R.clamp(de * k, -top, top));
        fire = x.l < 750 && burst < 1.4 && Math.hypot(R.wrap(az - aim.az), el - aim.el) < m.open;
      }
    }
    const n = R.stepGun(guns[st], fire, dt);
    for (let i = 0; i < n * 2; i++) { shots.push({p: [0, 0, 0], dir: R.dirOf(aim.az, aim.el).map((c) => c + (r() - .5) * .011), l: 1.6}); out.fired++; }
    shots = shots.filter((s) => { const a = s.p, c = a.map((q, i) => q + s.dir[i] * R.GUN.speed * dt); s.p = c; s.l -= dt; if (s.l <= 0) return false; if (!R.strike(b, a, c, size)) return true; out.hit++; return false; });
  }
  return {...out, secs: t, kills: b.kills, damage: b.damage, done: b.phase === 'drop', at: b.t, ammo: R.ORDER.reduce((n, k) => n + guns[k].ammo, 0), save};
}
export function many(who, runs = 100, o = {}) {
  const all = Array.from({length: runs}, (_, i) => raid(who, 1000 + i * 17, o)), mean = (k) => all.reduce((n, x) => n + x[k], 0) / runs, mid = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  return {done: all.filter((x) => x.done).length / runs * 100, rate: mean('hit') / Math.max(1, mean('fired')) * 100, kills: mean('kills'), wave: mean('wave'), lone: mean('lone'), flak: mean('flak'), mended: mean('mended'), secs: mean('secs'), lostAt: mid(all.filter((x) => !x.done).map((x) => x.at)), ammo: mean('ammo'), all};
}
for (const kv of (process.env.SET || '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); if (k === 'n') v.split('').forEach((c, i) => { R.WAVES[i].n = +c; }); else R.RAID[k] = +v; }
if (process.argv[1]?.endsWith('average.mjs')) {
  const [who = 'all', runs = 100, form = 'phone'] = process.argv.slice(2);
  for (const w of who === 'all' ? ['average', 'weak', 'none'] : [who]) {
    const o = many(w, +runs, {small: form !== 'pc', held: form === 'side' ? R.SIDEWAYS : 1});
    // the lost ones try again from the last attack
    let left = o.all.map((x, i) => [x, i]).filter(([x]) => !x.done && x.save), tries = [];
    for (let n = 0; n < 2 && R.takeUp; n++) { left = left.map(([x, i]) => [raid(w, 1000 + i * 17, {small: form !== 'pc', held: form === 'side' ? R.SIDEWAYS : 1, from: R.takeUp(x.save), keep: x.save}), i]).filter(([x]) => !x.done); tries.push(Math.round(100 - left.length / runs * 100)); }
    if (tries.length) console.log(`${w.padEnd(8)} finish with one more try from the last attack ${tries[0]}, with two ${tries[1]} of 100`);
    console.log(`${w.padEnd(8)} finish ${o.done.toFixed(0).padStart(3)} of 100 | lost at clock ${o.lostAt?.toFixed(0) ?? '-'} of ${R.TARGET_AT} | rounds that hit ${o.rate.toFixed(0)} % | shot down ${o.kills.toFixed(0)} | damage: attacks ${o.wave.toFixed(0)}, lone ${o.lone.toFixed(0)}, flak ${o.flak.toFixed(0)}, mended ${o.mended.toFixed(0)} | ${o.secs.toFixed(0)} s | rounds left ${o.ammo.toFixed(0)}`);
  }
}
