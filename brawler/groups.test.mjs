// Spin Street's groups: five at once, twice, after each man was met alone. Four players fight the whole street; one who stands still has to lose, and giving each man his answer has to win more often than only hitting.
//   node brawler/groups.test.mjs [tries]
import * as C from './core.js';
let bad = 0; const check = (c, what) => { if (!c) { bad++; console.log('FAIL ' + what); } else console.log('ok   ' + what); };
const AWAY = ['breaker', 'charge', 'slam', 'cling', 'spin'], DT = 1 / 60, N = +process.argv[2] || 60, MOVES = ['jab', 'cross', 'hook', 'kick'], live = (g) => g.fighters.filter((f) => f.team === 1 && f.state !== 'ko');
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), s | 1); s ^= s + Math.imul(s ^ (s >>> 7), s | 61); s = s >>> 0; return ((s + 0x9e3779b9 * (seed = seed + 1 | 0)) >>> 0) / 4294967296; }; }
const KNOW = {idle: null, hits: {react: 9, sees: 0, gap: 0.3}, clumsy: {react: 0.36, sees: 0.45, gap: 0.5}, right: {react: 0.2, sees: 0.9, gap: 0.34}};
const LEAD = {yards: 'bigcoo', market: 'crumb', ledger: 'auditor', tower: 'starch'}, STREETS = Object.keys(LEAD);
function game(seed, easy, area) {   // on a later street he comes as strong as the story makes him: the leaders before are beaten (4 on five of his numbers each), and he bought a little
  const g = Object.assign(C.newGame({seed, feel: process.env.FEEL !== '0'}), {easy}); if (!area || area === 'spin') return g;
  const n = STREETS.indexOf(area), p = g.players[0]; g.beaten = STREETS.slice(0, n).map((a) => LEAD[a]); for (const s in p.stats) p.stats[s] = 10 + 2 + 3.2 * n; if (globalThis.__LEAD) { g.progress[area] = C.AREAS[area].total; g.leadLost = globalThis.__LEAD.lost || 0; g.progress['lost_' + LEAD[area]] = globalThis.__LEAD.lost || 0; if (globalThis.__LEAD.wound) g.wounds[LEAD[area]] = globalThis.__LEAD.wound; } C.enterArea(g, area, 6); p.hp = C.maxHp(p); return g;
}
export function run(how, seed, secs = 240, easy = false, area = 'spin') {
  const g = game(seed, easy, area), p = g.players[0], R = rng(seed * 7919), k = globalThis.__LEAD?.know || KNOW[how], plan = new Map(); let last = -9, n = 0, grabAt = -9, most = 0, four = 0, side = 0, lesson = 0, pairs = 0, inside = 0, both = 0, same = 0, gang = null; const hurt = {};
  for (let i = 0; i < secs * 60; i++) {
    const T = i / 60, L = live(g), boss = L.find((f) => C.KINDS[f.kind].boss); if (boss && gang == null) gang = T; most = Math.max(most, L.length); if (area === 'spin' && g.spawned <= 3) lesson = Math.max(lesson, L.length); if (L.length >= 4) four += DT;
    {   // in the picture: is one standing man inside another (closer than two thirds of a man's width, 0.65 m)? is somebody on each side?
      const S = L.filter((f) => f.group && !['down', 'getup', 'held', 'hurt'].includes(f.state) && f.y <= 0.1 && Math.sign(f.x - p.x) === f.flank && Math.abs(f.x - p.x) < 7);
      for (let a = 0; a < S.length; a++) for (let b = a + 1; b < S.length; b++) { pairs++; if (Math.abs(S[a].x - S[b].x) < 0.65) inside++; }
      for (const k of ['pigeon', 'presser', 'baker']) same = Math.max(same, L.filter((f) => f.kind === k).length); if (L.some((f) => f.x < p.x) && L.some((f) => f.x > p.x)) both += DT;
    }
    if (p.state === 'ko') return {won: 0, g, hurt, T, gang: gang ?? T, leader: gang != null, hp: 0, pairs, inside, both, same, most, four, lesson, money: g.money, spawned: g.spawned};
    if (g.spawned >= C.tot(g) && !L.length && (area === 'spin' || g.beaten.includes(LEAD[area]))) return {won: 1, g, hurt, T, gang: gang ?? T, leader: true, hp: p.hp, pairs, inside, both, same, most, four, lesson, money: g.money + g.coins.reduce((a, c) => a + (c.value || 0), 0), spawned: g.spawned};
    const q = {x: 0, z: 0}, lies = k && g.feel && ['down', 'getup'].includes(p.state);
    if (lies) { if (how !== 'hits' || i % 24 < 3) q.punch = i % 12 < 3; }   // about five presses a second to get up, half as many from him who only hits
    else if (!k) { /* stands there */ }
    else if (!L.length) { const at = area === 'spin' ? 23 : C.AREAS[area].length - 14; if (Math.abs(p.x - at) > 1) q.x = p.x < at ? 1 : -1; }
    else if (p.held != null) { const o = L.filter((f) => f.id !== p.held && Math.abs(f.x - p.x) < 6), s = o.reduce((a, f) => a + Math.sign(f.x - p.x), 0) || p.face; q.x = Math.sign(s); if (i % 6 < 3) q.punch = true; }
    else {
      let blow = null, wrong = false;
      for (const f of L) {
        if (f.state !== 'attack' || Math.abs(f.x - p.x) > (['slam', 'charge'].includes(f.move) ? 4 : 2.4) || Math.abs(f.z - p.z) > 1) continue;
        const key = f.id + ':' + Math.round((T - f.t) * 5); if (!plan.has(key)) plan.set(key, plan.get(f.id + ':' + (Math.round((T - f.t) * 5) - 1)) ?? R() < k.sees);
        const m = C.moveFor(f); if (plan.get(key) && f.t > k.react && f.t < m.b) { if (k.wrong && !plan.has('w' + key)) plan.set('w' + key, plan.get('w' + f.id + ':' + (Math.round((T - f.t) * 5) - 1)) ?? R() < k.wrong); if (!blow || AWAY.includes(f.move)) { blow = f; wrong = !!plan.get('w' + key); } }
      }
      const f = L.reduce((a, b) => { const d = (o) => Math.abs(o.x - p.x) + Math.abs(o.z - p.z) + (['down', 'getup'].includes(o.state) ? 4 : 0) - (how !== 'hits' && o.stagger > 0 ? 2.5 : 0); return d(b) < d(a) ? b : a; });
      const dx = f.x - p.x, dz = f.z - p.z, sx = Math.sign(dx) || 1, near = Math.abs(dx) < 1.15 && Math.abs(dz) < 0.5, tap = T - last > k.gap * (how === 'right' && f.open > 0 ? 0.75 : 1);
      if (!blow) side = 0;
      if (blow && AWAY.includes(blow.move) !== wrong) { q.z = side ||= p.z > 2.1 ? -1 : 1; if (blow.move === 'slam') q.x = -Math.sign(blow.x - p.x); }
      else if (blow) q.block = true;
      else if (how !== 'hits' && f.way === 'grab' && near && !(f.stagger > 0) && T - grabAt > 0.5 && (how === 'right' || R() < 0.02)) { q.grab = true; q.x = sx * 0.1; grabAt = T; }
      else if (near) { if (tap) { q.move = MOVES[n++ % 4]; q.x = sx * 0.2; last = T; } }
      else { q.x = Math.abs(dx) > 1 ? sx : 0; q.z = Math.max(-1, Math.min(1, dz * 3)); }
    }
    const was = p.hp; C.step(g, DT, [q]); globalThis.__LOOK?.(g); if (p.hp < was - 0.5) { const by = L.filter((f) => f.state === 'attack' && Math.abs(f.x - p.x) < 3.5).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0], k = by ? by.kind + ' ' + by.move : '?'; hurt[k] = Math.round((hurt[k] || 0) + was - p.hp); }
  }
  return {won: 0, g, hurt, T: secs, gang: gang ?? secs, leader: gang != null, hp: p.hp, pairs, inside, both, same, most, four, lesson, money: g.money, spawned: g.spawned};
}
if (!process.env.LIB) {
const T = {}, MONEY = {yards: 84, market: 133, ledger: 200, tower: 361};
for (const how of Object.keys(KNOW)) {
  const r = Array.from({length: N}, (_, s) => run(how, 100 + s * 7)), m = (q) => r.reduce((a, o) => a + o[q], 0) / N, w = r.filter((o) => o.won); T[how] = {r, won: m('won')};
  console.log(`${how.padEnd(7)} wins ${(m('won') * 100).toFixed(0).padStart(3)} %   ${m('T').toFixed(0)} s (longest ${Math.max(...r.map((o) => o.T)).toFixed(0)})   beaten or sent ${m('spawned').toFixed(1)}   most at once ${Math.max(...r.map((o) => o.most))}   four and more ${m('four').toFixed(0)} s   both sides ${m('both').toFixed(0)} s   one inside another ${(100 * m('inside') / (m('pairs') || 1)).toFixed(1)} %   health left ${(w.reduce((a, o) => a + o.hp, 0) / (w.length || 1)).toFixed(0)}   money ${(w.reduce((a, o) => a + o.money, 0) / (w.length || 1)).toFixed(0)}`);
}
check(T.idle.won === 0 && T.idle.r.every((o) => o.T < 60), 'a hero who only stands there goes down, every time and within a minute');
check(T.right.won > T.hits.won + 0.35, 'the right answers win clearly more often than only hitting');
check(T.right.won >= 0.9, 'and nearly always');
check(T.hits.won >= 0.25 && T.hits.won <= 0.6, 'somebody who only hits has a chance, less than about one in two');
{ const w = (how) => { let n = 0; for (let s = 0; s < N; s++) n += run(how, 100 + s * 7, 240, true).won; return n / N; }, c = w('clumsy'), i = w('idle'); console.log(`EASY: clumsy wins ${(c * 100).toFixed(0)} %, idle ${(i * 100).toFixed(0)} %`); check(c >= 0.8 && i === 0, 'on EASY a clumsy player gets through, one who stands still does not'); }
check(Object.values(T).every((q) => q.r.every((o) => o.same <= 2)), 'never three of a kind at once');
{ const a = Object.values(T).flatMap((q) => q.r), s = (k) => a.reduce((x, o) => x + o[k], 0); check(s('inside') / s('pairs') < 0.03, `nobody stands inside another (${(100 * s('inside') / s('pairs')).toFixed(1)} % of the time)`); }
check(Object.values(T).every((q) => q.r.every((o) => o.lesson <= 1)), 'each of the three kinds is met alone first');
check(T.right.r.filter((o) => o.won).every((o) => o.most >= 4 && o.most <= 5), 'then four or five are there at once, never more');
{ const g = C.newGame({seed: 3}); g.beaten = ['bigcoo']; check(C.tot(g) === 3, 'after the first leader the street is only the way through: three men'); const s = C.newGame({seed: 3, short: true}); check(C.tot(s) === 3, 'the short round is three men'); }
{ const g = C.newGame({seed: 3}); g.beaten = ['bigcoo']; g.spawned = 3; g.fighters = g.fighters.filter((f) => f.team !== 1); check(C.streetCleared(g), 'and then counts as cleared, so that his money is saved'); }
const mean = (l, q) => l.reduce((a, o) => a + o[q], 0) / (l.length || 1), n = Math.max(12, Math.round(N / 3));
for (const area of ['spin', ...STREETS]) {   // every street: the right answers clear it at least a quarter faster, the leader included (or up to him, where whoever only hits does not get past him at the first try); money as before the groups
  const all = {}; for (const how of ['idle', 'hits', 'right']) { const r = area === 'spin' ? T[how].r : Array.from({length: n}, (_, s) => run(how, 100 + s * 7, 300, false, area)); all[how] = {r, won: r.filter((o) => o.won)}; }
  const x = all.hits.won.length ? mean(all.right.won, 'T') / mean(all.hits.won, 'T') : mean(all.right.r, 'gang') / mean(all.hits.r.filter((o) => o.leader), 'gang'), a = Object.values(all).flatMap((q) => q.r), into = a.reduce((s, o) => s + o.inside, 0) / a.reduce((s, o) => s + o.pairs, 0);
  console.log(`${area.padEnd(7)} right wins ${(100 * all.right.won.length / all.right.r.length).toFixed(0)} % in ${mean(all.right.won, 'T').toFixed(0)} s, hits ${(100 * all.hits.won.length / all.hits.r.length).toFixed(0)} % in ${mean(all.hits.won, 'T').toFixed(0)} s: x ${x.toFixed(2)}   gangs alone ${mean(all.right.r, 'gang').toFixed(0)} against ${mean(all.hits.r.filter((o) => o.leader), 'gang').toFixed(0)} s   money ${mean(all.right.won, 'money').toFixed(0)}   inside ${(100 * into).toFixed(1)} %`);
  check(all.hits.r.some((o) => o.leader) && x <= 0.75, `${area}: the right answers are at least a quarter faster`); check(all.right.won.length >= 0.9 * all.right.r.length && !all.idle.won.length, `${area}: they win, and nobody wins by standing there`); check(into < 0.03, `${area}: bodies stay apart`);
  if (MONEY[area]) check(Math.abs(mean(all.right.won, 'money') / MONEY[area] - 1) < 0.12, `${area}: about $${MONEY[area]} as before`);
}
process.exit(bad ? 1 : 0);
}
