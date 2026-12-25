// How much of the time a fighter is over 40 px wide in the gunner's view, from the rules alone (no graphics, seconds to run): a simple gunner who follows the nearest fighter and fires in
// short bursts, as in skyfilm.py. node dday/tests/inview.mjs [from 20] [to 140] [runs 12]
const R = await import(process.env.RULES || '../js/rules.js');   // RULES=file:///... measures another version
const [FROM = 20, TO = 140, RUNS = 12] = process.argv.slice(2).map(Number), DT = 1 / 60, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const FORMS = {phone: [915, 412, true, 54], pc: [1280, 720, false, 54], upright: [412, 915, true, null]};
export function play(form, seed, gunner = true) {
  const [W, H, small, fv] = FORMS[form], vfov = fv ? fv * R.D2R : 2 * Math.atan(Math.tan(22 * R.D2R) / (W / H)), ty = Math.tan(vfov / 2), tx = ty * W / H, px = H / (2 * ty);
  const b = R.newBattle(seed), g = R.newGun('top'), st = R.STATIONS.top, rounds = []; let az = 0, el = .3, all = 0, big = 0, any = 0, unseen = 0, hits = 0, gap = 0, worst = 0, most = 0, took = 0;
  const seen = (p) => { const a = wrap(Math.atan2(p[0], -p[2]) - az), l = Math.hypot(...p), e = Math.asin(p[1] / l), d = R.dirOf(a, 0); const x = Math.tan(a), y = Math.tan(e - el) / Math.max(.2, Math.cos(a)); return Math.cos(a) > 0 && Math.abs(x) < tx && Math.abs(y) < ty; };
  const wide = (p) => { const l = Math.hypot(...p); return 10.5 * Math.min(7, Math.max(1, l * (small ? .046 : .015) / 10.5) * (small ? 1.25 : 1)) / l * px; };
  while (b.t < TO && b.phase === 'run') {
    const now = b.t * 1000; b.damage = Math.min(b.damage, 20); const was = b.damage;
    const live = b.enemies.filter((e) => e.state !== 'down').sort((x, y) => Math.hypot(...x.p) - Math.hypot(...y.p)), e = live[0]; let fire = false;
    if (e) { const l = Math.hypot(...e.p), lead = l / 880 * .7, p = e.p.map((c, i) => c + e.v[i] * lead), ta = Math.atan2(p[0], -p[2]) + .02 * Math.sin(now / 370), te = Math.asin(p[1] / Math.hypot(...p)) + .015 * Math.sin(now / 290), da = wrap(ta - az);
      az += Math.max(-1.3 * DT, Math.min(1.3 * DT, da)); el += Math.max(-DT, Math.min(DT, te - el)); const c = R.clampAim(st, az, el); el = c.el; fire = gunner && l < 600 && Math.abs(da) < .12 && now % 2600 < 1500; }
    const n = R.stepGun(g, fire, DT); g.ammo = 900; g.locked = false; g.heat = Math.min(g.heat, .5);
    for (let i = 0; i < n * 2; i++) { const d = R.dirOf(az, el).map((c) => c + (b.rnd() - .5) * .011); rounds.push({p: d.map((c) => c * 2), v: d.map((c) => c * 880), t: 0}); }
    for (let i = rounds.length - 1; i >= 0; i--) { const q = rounds[i], c = q.p.map((x, k) => x + q.v[k] * DT); if (R.strike(b, q.p, c) || (q.t += DT) > 1.2) rounds.splice(i, 1); else q.p = c; }
    const ev = R.stepBattle(b, DT); R.stepLull(b, DT); R.stepSky(b, DT, {az, el, half: Math.atan(tx)});
    took += Math.max(0, b.damage - was);
    if (b.t < FROM) continue;
    most = Math.max(most, b.enemies.filter((x) => x.state !== 'down').length); all += DT; const near = b.enemies.filter((x) => x.state !== 'down' && seen(x.p));
    if (near.some((x) => wide(x.p) > 40)) { big += DT; gap = 0; } else { gap += DT; worst = Math.max(worst, gap); } if (near.some((x) => Math.hypot(...x.p) < 600)) any += DT;
    for (const x of b.enemies) if (x.firing) { hits += DT; if (!seen(x.p)) { if (x.lone) unseen += DT; } }
  }
  return {most, secs: all, big: big / all * 100, any: any / all * 100, kills: b.kills, damage: took, hits, unseen, worst};
}
for (const form of Object.keys(FORMS)) {
  const r = Array.from({length: RUNS}, (_, i) => play(form, 100 + i * 17)), mid = (k) => r.map((x) => x[k]).sort((a, b) => a - b)[RUNS >> 1];
  console.log(form.padEnd(8), 'over 40 px', Math.round(mid('big')) + ' % (' + Math.round(Math.min(...r.map((x) => x.big))) + ' to ' + Math.round(Math.max(...r.map((x) => x.big))) + ')', '| under 600 m', Math.round(mid('any')) + ' %', '| longest wait', mid('worst').toFixed(1) + ' s', '| kills', mid('kills'), '| damage', mid('damage').toFixed(0), '| seconds of lone fire from out of view', mid('unseen').toFixed(1));
}
