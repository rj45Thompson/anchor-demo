// COLLISIONS in the rules, measured in played streets: bodies inside bodies, blows that count with air between, and blows that pass through a body in front of them.
//   node brawler/tests/clash.mjs [tries per street and player, default 6] [reach.json: how far each blow is drawn]      exit 1 over the limits
// Inside = nearer than 0.40 m in x and 0.30 m in depth for more than 0.2 s (the same rule as the Unreal version's clash.py). A held man and one in the air are not counted.
import {readFileSync, existsSync} from 'fs';
process.env.LIB = '1'; const {run} = await import('../groups.test.mjs'), C = await import('../core.js');
const N = +process.argv[2] || 6, R = process.argv[3] && existsSync(process.argv[3]) ? JSON.parse(readFileSync(process.argv[3], 'utf8')) : null, DT = 1 / 60;
const boss = (f) => C.KINDS[f.kind].boss, lie = (f) => ['down', 'getup'].includes(f.state), sum = {}; let total = 0;
const box = {};   // per street: time inside, by kind of pair
const add = (o, k, n = 1) => (o[k] = (o[k] || 0) + n);
let O = new Map(), P = new Map(), prevHp = new Map(), street = '', hits = {}, miss = {}, T = 0, seenAtk = new Map(), prev = new Map(), jump = 0;
globalThis.__LOOK = (g) => {
  const U = g.fighters.filter((f) => f.state !== 'ko' && !f.away); T += DT;
  for (let i = 0; i < U.length; i++) for (let k = 0; k < i; k++) {
    const a = U[i], b = U[k]; if (a.state === 'held' || b.state === 'held' || a.y > 0.3 || b.y > 0.3) continue;
    const key = Math.min(a.id, b.id) + ':' + Math.max(a.id, b.id), near = Math.abs(a.x - b.x) < 0.4 && Math.abs(a.z - b.z) < 0.3;
    const kind = (lie(a) || lie(b) ? 'lying' : boss(a) || boss(b) ? 'leader' : a.team !== b.team ? 'hero' : 'men') ;
    const s = C.KINDS[a.kind].size + C.KINDS[b.kind].size, ov = Math.hypot((a.x - b.x) / (0.35 * s), (a.z - b.z) / (0.3 * s)) < 0.75; if (ov) { const o2 = O.get(key) || {t: 0}; o2.t += DT; O.set(key, o2); if (o2.t > 0.2) add(box[street] ||= {}, kind + 'o', DT); } else O.delete(key);
    if (near) { const q = P.get(key) || {t: 0, kind}; q.t += DT; P.set(key, q); if (q.t > 0.2) add(box[street] ||= {}, q.kind, DT); if (Math.abs(q.t - 0.2) < DT) add(box[street] ||= {}, q.kind + '#'); } else P.delete(key);
  }
  for (const f of U) if (!(f.y > 0.3) && ['idle', 'walk', 'block'].includes(f.state)) for (const o of g.objects) if (['crate', 'barrel', 'planter', 'can'].includes(o.kind) && Math.hypot((f.x - o.x) / 0.45, (f.z - o.z) / 0.32) < 0.8) add(box[street] ||= {}, 'thing', DT);
  for (const f of U) { const q = prev.get(f.id); if (q && ['idle', 'walk', 'block'].includes(f.state) && q.s === f.state && Math.hypot(f.x - q.x, f.z - q.z) > 0.1 && !(f.stepT > 0)) jump++; prev.set(f.id, {x: f.x, z: f.z, s: f.state}); }
  for (const f of g.fighters) { if (f.state !== 'attack') { seenAtk.delete(f.id); continue; } const m = C.moveFor(f); if (!m?.dmg) continue; let q = seenAtk.get(f.id); if (!q || q.mv !== f.move || q.t > f.t) seenAtk.set(f.id, q = {mv: f.move, t: f.t, n: 0, through: false}); q.t = f.t;
    const reach = R?.[f.team === 1 ? f.kind : 'mags']?.moves[f.move]?.drawn, own = f.team === 1 ? f.kind : 'hero', id = own + ' ' + f.move;
    for (const o of g.fighters) { if (o === f || o.team === f.team) continue; const was = prevHp.get(o.id); const ahead = (o.x - f.x) * f.face, dz = Math.abs(o.z - f.z);
      if (f.hits.includes(o.id) && !q['h' + o.id]) { q['h' + o.id] = 1; q.n++; const body = 0.24 * C.KINDS[o.kind].size + (o.state === 'attack' ? 0.06 : 0); (hits[id] ||= []).push({x: ahead, z: dz, gap: reach != null && !m.both ? ahead - body - reach : null, behind: ahead < 0 && !m.both}); }
      // straight through somebody: in the window the drawn limb is where his body is, in the same lane, and he takes nothing
      else if (!f.hits.includes(o.id) && f.t >= m.a && f.t <= m.b && !(o.inv > 0) && o.y < 0.3 && ['idle', 'walk', 'hurt', 'attack'].includes(o.state) && ahead > 0 && dz < 0.25 && reach != null && ahead + 0.0 < reach && !(o.thick)) q.through = o.id; }
    if (q.through && f.t > m.b && !q.done) { q.done = 1; if (!f.hits.includes(q.through)) add(miss, id); } }
};
const rows = []; const pct = (v, p) => v[Math.min(v.length - 1, Math.floor(v.length * p))];
for (street of ['spin', 'yards', 'market', 'ledger', 'tower']) { const t0 = T; for (const how of ['clumsy', 'hits', 'right']) for (let s = 0; s < N; s++) { P = new Map(); O = new Map(); seenAtk = new Map(); prev = new Map(); run(how, 100 + s * 7, 240, false, street); }
  const b = box[street] || {}, t = (T - t0) / 60; sum[street] = b; console.log(`${street.padEnd(7)} ${t.toFixed(0).padStart(3)} min   inside one another, seconds a minute (times a minute): ` + ['hero', 'men', 'leader', 'lying'].map((k) => `${k} ${((b[k] || 0) / t).toFixed(2)} (${((b[k + '#'] || 0) / t).toFixed(1)})`).join('   ') + `   standing in a crate or bin ${((b.thing || 0) / t).toFixed(2)}` + '      ovals more than a quarter into each other, seconds a minute: ' + ['hero', 'men', 'leader', 'lying'].map((k) => `${k} ${((b[k + 'o'] || 0) / t).toFixed(1)}`).join('  ')); }
console.log(`jumps of more than 10 cm in one step: ${(jump / (T / 60)).toFixed(2)} a minute`);
let far = 0, deep = 0, all = 0;
for (const [id, v] of Object.entries(hits).sort((a, b) => b[1].length - a[1].length)) { const x = v.map((q) => q.x).sort((a, b) => a - b), z = v.map((q) => q.z).sort((a, b) => a - b), G = v.map((q) => q.gap).filter((q) => q != null).sort((a, b) => a - b), over = z.filter((q) => q > 0.45).length, air = G.filter((q) => q > 0.12).length; all += v.length; far += air; deep += over;
  console.log(`${id.padEnd(17)} ${String(v.length).padStart(5)} hits   x median ${pct(x, .5).toFixed(2)} 95 % ${pct(x, .95).toFixed(2)}   depth median ${pct(z, .5).toFixed(2)} 95 % ${pct(z, .95).toFixed(2)}, over 0.45 m ${(100 * over / v.length).toFixed(0)} %   ${G.length ? `air before the body: 95 % ${pct(G, .95).toFixed(2)} m, over 12 cm ${(100 * air / G.length).toFixed(0)} %` : ''}${R ? `   through a body without a hit ${miss[id] || 0}` : ''}   behind him ${v.filter((q) => q.behind).length}`); }
console.log(`ALL ${all} hits: over 0.45 m apart in depth ${(100 * deep / all).toFixed(1)} %, over 0.35 m ${(100 * Object.entries(hits).filter(([k]) => !/slam|spin|burst|turnkick/.test(k)).flatMap((q) => q[1]).filter((q) => q.z > 0.35).length / all).toFixed(1)} % (without round blows)${R ? `, more than 12 cm of air ${(100 * far / all).toFixed(1)} %` : ''}`);
