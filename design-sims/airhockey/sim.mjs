// Air Hockey 4-player FFA headless sim: the HARNESS around ../../air-hockey/core.mjs (rules live there). Pure node, no deps, seeded.
// Usage: node sim.mjs --matches 1000 --seed 1 [--set key=val ...] [--json]
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RULES, PU_TYPES, mulberry32, playMatch } from '../../air-hockey/core.mjs';
export { RULES, mulberry32 };
const hash = (a, b) => { let h = (a ^ Math.imul(b + 0x9E3779B9, 0x85EBCA6B)) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35); return (h ^ (h >>> 16)) >>> 0; };
export function runMatch(seats, seed, R = RULES, matchIndex) { return playMatch(seats, seed, R, matchIndex); }
// ---------------- harness ----------------
const S = (skill, o = {}) => ({ skill, lat: 0, cam: false, assist: false, ...o });
function rot(a, k) { return a.map((_, i) => a[(i + k) % 4]); }
export function buildPlan(n) {
  const plan = []; const add = (name, count, mk) => { for (let i = 0; i < count; i++) plan.push({ name, seats: mk(i), ri: i % 4 }); };
  add('EQ2', Math.round(n * .16), () => [S(2), S(2), S(2), S(2)]);
  add('EQ1', Math.round(n * .03), () => [S(1), S(1), S(1), S(1)]);
  add('EQ3', Math.round(n * .03), () => [S(3), S(3), S(3), S(3)]);
  add('TOPNOV', Math.round(n * .22), i => rot([S(3), S(0), S(0), S(0)], i % 4));
  add('MIXED', Math.round(n * .16), i => rot([S(0), S(1), S(2), S(3)], i % 4));
  add('LAT', Math.round(n * .14), i => rot([S(2, { lat: 50 }), S(2), S(2), S(2)], i % 4));
  add('CAM', Math.round(n * .14), i => rot([S(2, { cam: true }), S(2), S(2), S(2)], i % 4));
  add('ASSIST', n - plan.length, i => rot([S(0, { assist: true }), S(1), S(1), S(1)], i % 4));
  return plan;
}
const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };
const pct = (a, q) => { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(q * b.length))]; };
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);

export function runAll(n, seed, R = RULES) {
  const plan = buildPlan(n), res = [];
  plan.forEach((m, i) => { const r = runMatch(m.seats, hash(seed, i), R, i); r.cfg = m.name; r.seats = m.seats; r.rot = m.ri; res.push(r); });
  return { plan, res };
}
export function metrics(res, R = RULES) {
  const by = k => res.filter(r => r.cfg === k);
  const eq = res.filter(r => ['EQ1', 'EQ2', 'EQ3'].includes(r.cfg)), eq2 = by('EQ2');
  const M = {};
  M.durMed = med(res.map(r => r.dur)); M.durP90 = pct(res.map(r => r.dur), 0.9);
  const fe = res.filter(r => r.firstElim > 0 && !r.timedOut || r.firstElim > 0);
  M.firstElimOK = mean(fe.map(r => (r.firstElim / r.dur >= 0.4 ? 1 : 0)));
  // comeback: unique trailing alive player at 50% of match
  let tr = 0, trw = 0;
  for (const r of eq) { const sn = r.snaps[Math.min(r.snaps.length - 1, Math.floor(r.dur * 0.5))]; if (!sn) continue;
    const mn = Math.min(...sn), idx = sn.map((v, i) => v === mn ? i : -1).filter(i => i >= 0);
    if (idx.length === 1 && mn > 0) { tr++; if (r.winner === idx[0]) trw++; } }
  M.comeback = tr ? trw / tr : NaN; M.comebackN = tr;
  const tn = by('TOPNOV'); let ah = 0, tot = 0, topW = 0, novW = 0;
  for (const r of tn) { const ts = r.seats.findIndex(s => s.skill === 3); for (let i = 0; i < 4; i++) if (i !== ts) { tot++; if (r.place[ts] < r.place[i]) ah++; } if (r.winner === ts) topW++; else novW++; }
  M.topBeatsNov = ah / (tot || 1); M.topWin = topW / (tn.length || 1); M.novWinAny = novW / (tn.length || 1);
  const mx = by('MIXED'); let nw = 0; for (const r of mx) if (r.seats[r.winner].skill === 0) nw++; M.mixedNovWin = nw / (mx.length || 1);
  let ns = 0, nn = 0; for (const r of [...tn, ...mx]) r.seats.forEach((st, i) => { if (st.skill === 0) { nn++; if (r.winner === i) ns++; } }); M.novSeatWin = ns / (nn || 1);
  let tw = 0; for (const r of mx) if (r.seats[r.winner].skill === 3) tw++; M.mixedTopWin = tw / (mx.length || 1);
  const sw = [0, 0, 0, 0]; for (const r of eq) sw[r.winner]++; M.seatWin = sw.map(v => v / eq.length); M.seatBiasEq = Math.max(...M.seatWin.map(v => Math.abs(v - 0.25)));
  const sa = [0, 0, 0, 0]; for (const r of res) if (!r.tie) sa[r.winner]++; const nt = sa.reduce((x, y) => x + y, 0); M.seatWinAll = sa.map(v => v / nt); M.seatBias = Math.max(...M.seatWinAll.map(v => Math.abs(v - 0.25)));
  // power-up impact: win rate of the FIRST collector of a type, normalised by that seat's baseline win rate in its config
  // (removes skill/seat confound), then divided by the same ratio for the harmless 'star' item (removes the confound that
  // whoever is active near the centre wins more anyway). Fair share = 1.0.
  const base = {}; for (const r of res) { const k = r.cfg + ':' + r.rot; (base[k] = base[k] || { n: 0, w: [0, 0, 0, 0] }); base[k].n++; base[k].w[r.winner]++; }
  const raw = {}; for (const ty of PU_TYPES) { let n = 0, w = 0, e = 0; for (const r of res) if (ty in r.firstPU) { const b = base[r.cfg + ':' + r.rot]; n++; if (r.winner === r.firstPU[ty]) w++; e += b.w[r.firstPU[ty]] / b.n; } raw[ty] = { n, ratio: e ? w / e : NaN }; }
  M.puRatio = {}; for (const ty of PU_TYPES) if (ty !== 'star') M.puRatio[ty] = { n: raw[ty].n, ratio: raw[ty].ratio / raw.star.ratio };
  M.puStarRaw = raw.star.ratio;
  M.puMax = Math.max(...Object.values(M.puRatio).map(x => x.ratio)); M.puMin = Math.min(...Object.values(M.puRatio).map(x => x.ratio));
  M.maxNoTouch = Math.max(...res.map(r => r.maxNoTouch));
  const lt = by('LAT'); let lw = 0; for (const r of lt) { const ls = r.seats.findIndex(s => s.lat > 0); if (r.winner === ls) lw++; } M.latWin = lw / (lt.length || 1);
  const cm = by('CAM'); let cw = 0; for (const r of cm) { const cs = r.seats.findIndex(s => s.cam); if (r.winner === cs) cw++; } M.camWin = cw / (cm.length || 1);
  const as = by('ASSIST'); let aw = 0; for (const r of as) { const a = r.seats.findIndex(s => s.assist); if (r.winner === a) aw++; } M.assistWin = aw / (as.length || 1);
  let spec = []; for (const r of res) for (let i = 0; i < 4; i++) if (r.elimT[i] > 0) spec.push(r.dur - r.elimT[i]);
  M.spectateMed = med(spec);
  M.tieRate = mean(res.map(r => (r.tie || r.timedOut ? 1 : 0)));
  M.capRate = mean(res.map(r => (r.timedOut ? 1 : 0)));
  M.goalsPerMin = mean(res.map(r => r.goals / (r.dur / 60)));
  M.eq2DurMed = med(eq2.map(r => r.dur));
  return M;
}
const f = (v, d = 2) => (typeof v === 'number' ? v.toFixed(d) : v);
export function checks(M) {
  const C = [];
  const add = (id, name, val, target, pass) => C.push({ id, name, val, target, pass });
  add('RH-001', 'median match length (s)', f(M.durMed, 1), '90..180', M.durMed >= 90 && M.durMed <= 180);
  add('RH-001b', 'p90 match length (s)', f(M.durP90, 1), '<=240', M.durP90 <= 240);
  add('RH-002', 'first elimination at >=40% of match (share of matches)', f(M.firstElimOK), '>=0.90', M.firstElimOK >= 0.9);
  add('RH-003', `trailing at 50% still wins (n=${M.comebackN})`, f(M.comeback), '>=0.10', M.comeback >= 0.10);
  add('RH-004a', 'top-skill placed ahead of a novice', f(M.topBeatsNov), '>=0.75', M.topBeatsNov >= 0.75);
  add('RH-004b', 'win rate of a novice seat (TOPNOV+MIXED pooled)', f(M.novSeatWin), '>=0.10', M.novSeatWin >= 0.10);
  add('RH-004d', 'novice wins a MIXED match (vs skills 1,2,3)', f(M.mixedNovWin), '>=0.05', M.mixedNovWin >= 0.05);
  add('RH-004c', 'a novice wins vs 1 top + 3 novices', f(M.novWinAny), '>=0.10', M.novWinAny >= 0.10);
  add('RH-005', 'seat bias max |win-0.25| (all seatings, rotation-balanced)', f(M.seatBias, 3), '<0.05', M.seatBias < 0.05);
  add('RH-006', `power-up first-collector win ratio max (min ${f(M.puMin)})`, f(M.puMax), '<=1.5', M.puMax <= 1.5);
  add('RH-007', 'longest puck-in-play without a paddle touch (s)', f(M.maxNoTouch, 2), '<=8', M.maxNoTouch <= 8);
  add('RH-008', '50 ms phone latency seat win rate', f(M.latWin), '>=0.15', M.latWin >= 0.15);
  add('RH-009', 'camera-input seat win rate', f(M.camWin), '>=0.15', M.camWin >= 0.15);
  add('RH-010', 'assist-mode novice win rate vs 3 skill-1', f(M.assistWin), '>=0.15', M.assistWin >= 0.15);
  add('RH-011', 'median spectate time of eliminated player (s)', f(M.spectateMed, 1), '<=45', M.spectateMed <= 45);
  add('RH-012', 'matches ending in cap/tie', f(M.tieRate), '<=0.05', M.tieRate <= 0.05);
  add('RH-013', 'goals per minute', f(M.goalsPerMin, 1), '8..30', M.goalsPerMin >= 8 && M.goalsPerMin <= 30);
  return C;
}
function main() {
  const a = process.argv.slice(2); const get = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const n = +get('--matches', 1000), seed = +get('--seed', 1); const R = { ...RULES };
  a.forEach((x, i) => { if (x === '--set') { const [k, v] = a[i + 1].split('='); R[k] = +v; } });
  const t0 = Date.now(); const { res } = runAll(n, seed, R); const M = metrics(res, R); const C = checks(M);
  console.log(`airhockey sim: ${n} matches, seed ${seed}, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  for (const c of C) console.log(`${c.pass ? 'PASS' : 'FAIL'}  ${c.id.padEnd(7)} ${String(c.val).padStart(8)}  target ${c.target.padEnd(8)} ${c.name}`);
  console.log('seat wins (all, equal-skill only):', M.seatWinAll.map(v => f(v)).join(' '), '/', M.seatWin.map(v => f(v)).join(' '), '| power-up ratios:', Object.entries(M.puRatio).map(([k, v]) => `${k}:${f(v.ratio)}(n${v.n})`).join(' '));
  console.log(`top win in TOPNOV ${f(M.topWin)}, MIXED top win ${f(M.mixedTopWin)}, cap rate ${f(M.capRate)}`);
  const pass = C.every(c => c.pass); console.log(pass ? 'ALL PASS' : `FAILED: ${C.filter(c => !c.pass).map(c => c.id).join(', ')}`);
  const out = get('--out', fileURLToPath(new URL('./results.json', import.meta.url)));
  fs.writeFileSync(out, JSON.stringify({ matches: n, seed, rules: R, checks: C, metrics: M }, null, 1));
  if (!a.includes('--no-exit-code')) process.exitCode = pass ? 0 : 1;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1].replace(/\//g, '\\').replace(/^\\([a-z])\\/i, '$1:\\') || process.argv[1] === fileURLToPath(import.meta.url)) main();
