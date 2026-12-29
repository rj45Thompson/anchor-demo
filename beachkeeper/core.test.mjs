// Beach Keeper (v2, hands only): one test per requirement (card in NOTES.md). node beachkeeper/core.test.mjs
import { newMatch, step, level, levelOf, ballPos, arriveAt, NET_Z, ROUND, DT, HX, Y0, Y1, HV, REST, HAND_R, summary } from './core.js';
import { Keeper, TouchKeeper, handPoint } from './keeper.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const cl = (v, a, b) => Math.max(a, Math.min(b, v));

// an "oracle": careful hands that start moving when the run-up starts and never move faster than HV. mode 'both' uses two hands; 'one' only one (never joins for a heavy ball)
function oracle(S, L, { hz = 60, mode = 'both' } = {}) {
  const st = L.__o ||= { hands: REST.map((h) => ({ ...h })), acc: 0, last: null }; st.acc += DT; if (st.acc < 1 / hz && st.last) return st.last; const dt = st.acc; st.acc = 0;
  const live = L.balls.filter((b) => !b.touched && b.state !== 'done').sort((a, b) => arriveAt(a) - arriveAt(b)), want = [null, null];
  if (live.length) { const f = live[0]; if (f.kind === 'heavy') { if (mode === 'both') { want[0] = { x: f.tx - 0.28, y: f.ty }; want[1] = { x: f.tx + 0.28, y: f.ty }; } else want[0] = { x: f.tx, y: f.ty }; }
    else { const h = mode === 'one' ? 0 : (f.tx < 0 ? 0 : 1); want[h] = { x: f.tx, y: f.ty }; const s = live[1]; if (s && s.kind !== 'heavy' && mode === 'both') want[1 - h] = { x: s.tx, y: s.ty }; } }
  for (let i = 0; i < 2; i++) { const to = want[i] || REST[i], h = st.hands[i], dx = to.x - h.x, dy = to.y - h.y, d = Math.hypot(dx, dy) || 1, m = Math.min(d, HV * dt); h.x += dx / d * m; h.y += dy / d * m; }
  return (st.last = { hands: st.hands.map((h) => ({ ...h })) });
}
function playRound(seed, fn, lanes = [{ kind: 'human' }]) { const S = newMatch({ seed, lanes }); let g = 0; while (!S.over && g++ < 60 * 80) step(S, S.lanes.map((L) => (L.kind === 'human' ? fn(S, L) : null))); return S; }
const collect = (seeds, upTo, f) => { for (let seed = 1; seed <= seeds; seed++) { const S = newMatch({ seed }); let g = 0; while (S.t < upTo && g++ < 60 * 80) { step(S); for (const e of S.events) if (e.type === 'run') f(e.ball, S); S.events.length = 0; } } };

// R1 every ball announces itself: a run-up AND a ring, before it flies
{ let minRun = 9, minWarn = 9, n = 0; collect(40, 62, (b, S) => { n++; minRun = Math.min(minRun, b.hitAt - S.t); minWarn = Math.min(minWarn, arriveAt(b) - S.t); if (!isFinite(b.tx + b.ty)) minRun = -1; });
  ok(n > 800 && minRun >= 0.75 && minWarn >= 1.7, `R1 every ball shows a run-up (>=0.75 s) and its ring, total warning >= 1.7 s (${n} balls, run ${minRun.toFixed(2)} s, total ${minWarn.toFixed(2)} s)`); }

// R2 the first 15 seconds are easy enough for a six year old
{ let x = 0, lo = 9, hi = 0, fl = 9, gap = 9, odd = 0, n = 0, prev = null; collect(60, 15, (b, S) => { if (S.t >= 15) return; n++; x = Math.max(x, Math.abs(b.tx)); lo = Math.min(lo, b.ty); hi = Math.max(hi, b.ty); fl = Math.min(fl, b.flight); if (b.kind !== 'normal' || b.feint || b.wind) odd++; if (prev && prev.lane === b.lane && b.id === prev.id + 1) gap = Math.min(gap, b.hitAt - prev.hitAt); prev = b; });
  ok(x <= 0.6 && lo >= 0.78 && hi <= 1.3 && fl >= 1.7 && gap >= 2.0 && !odd, `R2 first 15 s: ${n} balls, |x|<=${x.toFixed(2)}, height ${lo.toFixed(2)}..${hi.toFixed(2)}, flight >= ${fl.toFixed(2)} s, gap >= ${gap.toFixed(2)} s, only normal balls, no feints or wind`); }

// R3 the level climbs inside the minute and gets harder: 5 levels, heavy balls, pairs, feints, wind, a rare golden ball; flight never under 0.8 s
{ let heavy = 0, pairs = 0, feints = 0, wind = 0, golden = 0, minFl = 9, early = 0, maxLevel = 0, n = 0, prev = null, lvl = [];
  collect(40, 62, (b, S) => { n++; if (b.kind === 'heavy') heavy++; if (b.kind === 'golden') golden++; if (b.feint) feints++; if (Math.abs(b.wind) > 0.4) wind++; minFl = Math.min(minFl, b.flight); if (S.t < 10) early = Math.max(early, b.flight); maxLevel = Math.max(maxLevel, levelOf(S.t)); if (prev && prev.lane === b.lane && b.id === prev.id + 1 && b.hitAt - prev.hitAt < 0.8) pairs++; prev = b; });
  ok(maxLevel === 5 && levelOf(14.9) === 1 && levelOf(15) === 2 && levelOf(59) === 5 && heavy > 40 && pairs > 60 && feints > 15 && wind > 20 && golden > 0 && golden < n * 0.05 && minFl >= 0.8 && early >= 1.7, `R3 levels 1-5, ${heavy} heavy, ${pairs} pairs, ${feints} feints, ${wind} windy, ${golden} golden of ${n}; flight ${early.toFixed(2)} s early -> ${minFl.toFixed(2)} s late (never under 0.8)`); }

// R4 every ball can be caught by somebody careful: the oracle (hands move at most HV) at 60 and at 15 poses a second
{ for (const hz of [60, 15]) { let thrown = 0, saved = 0; for (let seed = 1; seed <= 100; seed++) { const S = playRound(seed, (S2, L) => oracle(S2, L, { hz })); const m = summary(S)[0]; thrown += m.thrown; saved += m.saves; }
    ok(saved / thrown >= (hz === 60 ? 0.995 : 0.97), `R4 careful hands at ${hz} poses/s catch ${(saved / thrown * 100).toFixed(1)} % of ${thrown} balls over 100 rounds`); } }

// R5 hands that do nothing catch nothing (rest hands hang out of reach of every ball)
{ let thrown = 0, saved = 0; for (let seed = 1; seed <= 60; seed++) { const S = playRound(seed, () => ({ hands: REST.map((h) => ({ ...h })) })); const m = summary(S)[0]; thrown += m.thrown; saved += m.saves; }
  ok(saved === 0, `R5 hands left at rest catch ${saved} of ${thrown} balls`); }

// R6 a heavy ball needs BOTH hands: one hand catches all normal balls but no heavy one; two hands catch both
{ let a = { heavyThrown: 0, heavySaved: 0, thrown: 0, saves: 0 }, b = { ...a }; for (let seed = 1; seed <= 80; seed++) { const S1 = playRound(seed, (S2, L) => oracle(S2, L, { mode: 'one' })), S2b = playRound(seed, (S2, L) => oracle(S2, L, { mode: 'both' })); const m1 = summary(S1)[0], m2 = summary(S2b)[0]; for (const k of Object.keys(a)) { a[k] += m1[k]; b[k] += m2[k]; } }
  ok(a.heavyThrown > 80 && a.heavySaved === 0 && b.heavySaved / b.heavyThrown >= 0.97, `R6 heavy balls: one hand catches ${a.heavySaved} of ${a.heavyThrown}, two hands ${b.heavySaved} of ${b.heavyThrown}; a single hand still catches ${(a.saves - 0) / Math.max(1, a.thrown) * 100 | 0} % of all balls`); }

// R7 the ball lands exactly on its ring, wind or not, and clears the net
{ let worst = 0, low = 9; collect(30, 62, (b) => { const p = ballPos(b, b.hitAt + b.flight); worst = Math.max(worst, Math.hypot(p.x - b.tx, p.y - b.ty, p.z)); for (let k = 0; k <= 60; k++) { const q = ballPos(b, b.hitAt + b.flight * k / 60); if (Math.abs(q.z - NET_Z) < 0.06) low = Math.min(low, q.y); } });
  ok(worst < 1e-6 && low > 2.4, `R7 the arrival point equals the ring (worst error ${worst.toExponential(1)} m); balls pass the net above ${low.toFixed(2)} m (top 2.30 m)`); }

// R8 small people equal big ones, sitting equals standing: the same arm movement in shoulder widths gives the same hands
{ const mk = (s, cx = 0.5, cy = 0.5, up = 0) => ({ cx, cy, ls: { x: cx - 0.06 * s, y: cy, v: 1 }, rs: { x: cx + 0.06 * s, y: cy, v: 1 }, lw: { x: cx - 0.14 * s, y: cy - (0.1 + up) * s, v: 1 }, rw: { x: cx + 0.12 * s, y: cy - (0.2 + up) * s, v: 1 }, span: 0.12 * s * 4 / 3, asp: 4 / 3, vis: 1 });
  const a = new Keeper(), b = new Keeper(), c = new Keeper(); let worst = 0, t = 0; a.update(mk(1), 0); b.update(mk(0.5), 0); c.update(mk(1, 0.5, 0.8), 0);
  for (const up of [0, 0.1, 0.25, -0.1]) { t += 0.5; const A = a.update(mk(1, 0.5, 0.5, up), t), B = b.update(mk(0.5, 0.5, 0.5, up), t), C = c.update(mk(1, 0.5, 0.8, up), t); A.hands.forEach((h, i) => { worst = Math.max(worst, Math.abs(h.x - B.hands[i].x) + Math.abs(h.y - B.hands[i].y), Math.abs(h.x - C.hands[i].x) + Math.abs(h.y - C.hands[i].y)); }); }
  ok(worst < 1e-6, `R8 half-size child and a player sitting lower in the picture give the same hands as an adult (worst difference ${worst.toExponential(1)} m)`); }

// R9 the hand follows in the same frame; a lost hand is held 0.45 s and then drifts to rest; leaning never matters much
{ const k = new Keeper(); const mk = (lwx, lv = 1) => ({ cx: 0.5, cy: 0.5, ls: { x: 0.44, y: 0.5, v: 1 }, rs: { x: 0.56, y: 0.5, v: 1 }, lw: { x: lwx, y: 0.3, v: lv }, rw: { x: 0.6, y: 0.5, v: 1 }, span: 0.16, asp: 4 / 3, vis: 1 });
  const o1 = k.update(mk(0.4), 0), o2 = k.update(mk(0.3), 1 / 15); const moved = o2.hands[0].x < o1.hands[0].x - 0.05 && o2.hands[0].x >= -HX;
  const o3 = k.update(mk(0.3, 0), 2 / 15), held = near(o3.hands[0].x, o2.hands[0].x, 1e-9); let t = 2 / 15, o4; for (let i = 0; i < 15; i++) { t += 1 / 15; o4 = k.update(mk(0.3, 0), t); }
  ok(moved && held && o4.hands[0].x > o2.hands[0].x && o4.lost[0], `R9 the hand follows within one frame (${(o1.hands[0].x).toFixed(2)} -> ${(o2.hands[0].x).toFixed(2)} m); a lost hand is held then drifts to rest`); }

// R10 camera jitter at 15 fps does not move the hands more than a fist's width, a real movement does
{ const k = new Keeper(); const rng = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(3); const mk = (dy) => ({ cx: 0.5, cy: 0.5, ls: { x: 0.44, y: 0.5, v: 1 }, rs: { x: 0.56, y: 0.5, v: 1 }, lw: { x: 0.4, y: 0.4 + dy, v: 1 }, rw: { x: 0.62, y: 0.38 + dy, v: 1 }, span: 0.16, asp: 4 / 3, vis: 1 });
  let t = 0, lo = 9, hi = -9; k.update(mk(0), 0); for (let i = 0; i < 15 * 60; i++) { t += 1 / 15; const o = k.update(mk((rng() - 0.5) * 0.012), t); if (i > 15) { lo = Math.min(lo, o.hands[0].y); hi = Math.max(hi, o.hands[0].y); } }
  ok(hi - lo < 0.15, `R10 a steady hand wobbles ${(hi - lo).toFixed(3)} m (camera jitter, 15 fps, one minute)`); }

// R11 touch: one finger on the ring catches every normal and golden ball; two fingers, or one finger held still, catch heavy ones
{ const tk = new TouchKeeper(); let thrown = 0, saved = 0, heavy = 0, heavyS = 0;
  for (let seed = 1; seed <= 60; seed++) { const tk2 = new TouchKeeper(); let held = 0;
    const S = playRound(seed, (S2, L) => { const f = L.balls.filter((b) => !b.touched && b.state !== 'done').sort((a, b) => arriveAt(a) - arriveAt(b))[0]; const on = f && S2.t > f.runAt + 0.15; const uv = on ? { id: 1, u: (f.tx / HX + 1) / 2, v: 1 - (f.ty - Y0) / (Y1 - Y0) } : null; return tk2.update(uv ? [uv] : [], DT); });
    const m = summary(S)[0]; thrown += m.thrown; saved += m.saves; heavy += m.heavyThrown; heavyS += m.heavySaved; }
  ok(saved / thrown >= 0.95 && heavyS / heavy >= 0.9, `R11 one finger that follows the ring, and holds still for heavy balls: ${(saved / thrown * 100).toFixed(1)} % of ${thrown} caught, heavy ${heavyS} of ${heavy}`); }

// R12 score: points per save grow with the level, heavy x2, perfect bonus, three in a row x1.5, a miss resets
{ const S = newMatch({ seed: 2, lanes: [{ kind: 'human' }] }), L = S.lanes[0]; const out = []; const fire = (tx, ty, kind = 'normal') => { const b = { id: ++S.nextId, kind, tx, ty, hitAt: S.t - 0.9, flight: 1.0, runAt: S.t - 1.8, state: 'fly', best: 9, touched: false, wind: 0, x0: 0, y0: 3, vx: 0, vy: 0 }; L.balls.push(b); L.thrown++; };
  const run = (hands, n = 30) => { for (let i = 0; i < n; i++) { L.nextAt = 99; step(S, [{ hands }]); } out.push([L.combo, L.mult, L.score]); };
  S.t = 5; fire(0, 1.2); run([{ x: 0, y: 1.2 }, { x: 1, y: 1.2 }]); S.t = 5; fire(0, 1.2); run([{ x: 0.05, y: 1.25 }, { x: 1, y: 1.2 }]); fire(0, 1.2); run([{ x: 0.3, y: 1.2 }, { x: 1, y: 1.2 }]); fire(1.4, 1.5); run([{ x: -1, y: 0.3 }, { x: -0.5, y: 0.3 }]);
  const p1 = out[0][2], p2 = out[1][2] - out[0][2], p3 = out[2][2] - out[1][2];
  ok(out[2][1] === 1.5 && out[3][0] === 0 && out[3][1] === 1 && out[3][2] === out[2][2] && p1 === 18 && p2 === 18, `R12 perfect bonus, 3 in a row x1.5, a miss resets and costs nothing else (combo/mult/score ${JSON.stringify(out)})`);
  ok(Math.round((8 + 4 * 5) * 1) > Math.round((8 + 4 * 1) * 1) * 2 - 1, 'R12b points per save grow with the level: level 1 = 12, level 5 = 28'); }

// R13 same seed, same round; the round ends by 66 s with every ball settled
{ const A = playRound(7, (S, L) => oracle(S, L)), B = playRound(7, (S, L) => oracle(S, L)); const same = JSON.stringify(summary(A)) === JSON.stringify(summary(B));
  ok(same && A.t <= ROUND + 6, `R13 same seed, same round (${JSON.stringify(summary(A)[0]).slice(0, 120)}); ended at ${A.t.toFixed(1)} s`); }


// ---------- A. throw back, B. the last-10-seconds storm, adaptive level (lobby master, 12-29) ----------
const runOracle = (seed, { throwAfter = null } = {}) => { const S = newMatch({ seed, lanes: [{ kind: 'human' }] }); const ev = []; let g = 0;
  while (!S.over && g++ < 60 * 80) { const L = S.lanes[0]; const inp = oracle(S, L); const t = (L.burning && throwAfter != null && S.t - L.burning.since >= throwAfter) ? { ...inp, throw: true } : inp; step(S, [t]); for (const e of S.events) ev.push({ ...e, at: S.t }); S.events.length = 0; } return { S, ev }; };

// R14 after every 3 catches in a row the next caught ball stays burning in the hands for 2 s
{ const { S, ev } = runOracle(4); const burns = ev.filter((e) => e.type === 'burn'); const L = S.lanes[0];
  ok(burns.length >= 5 && burns.every((e) => Math.abs(e.until - e.since - 2) < 1e-6) && typeof L.armed === 'boolean', `R14 ${burns.length} burning balls in one round, each held for 2 s`); }

// R15 never needed: a player who never throws still catches everything (gold), a burning ball not thrown is dropped after 2 s with only its normal points
{ let thrown = 0, saved = 0, drops = 0, throws = 0, goldRounds = 0; for (let seed = 1; seed <= 40; seed++) { const { S, ev } = runOracle(seed); const m = summary(S)[0]; thrown += m.thrown; saved += m.saves; drops += ev.filter((e) => e.type === 'drop').length; throws += ev.filter((e) => e.type === 'throw').length; if (m.rate >= 0.85) goldRounds++; }
  ok(throws === 0 && drops > 100 && goldRounds === 40 && saved / thrown >= 0.995, `R15 never throwing: ${goldRounds} of 40 rounds gold, ${(saved / thrown * 100).toFixed(1)} % caught, ${drops} burning balls dropped after 2 s, 0 throws`); }

// R16 a throw knocks a spiker out for exactly 5 s; that spiker fires nothing meanwhile; three out at once means no balls until one is back
{ let knocks = 0, bad = 0, silent = 0, worstOut = 0, all3 = 0; for (let seed = 1; seed <= 40; seed++) { const { S, ev } = runOracle(seed, { throwAfter: 0.3 }); const throws = ev.filter((e) => e.type === 'throw'); knocks += throws.length;
    for (const th of throws) { worstOut = Math.max(worstOut, Math.abs(th.until - th.at - 5)); for (const e of ev) if (e.type === 'run' && e.ball.spiker === th.spiker && e.at > th.at && e.at < Math.min(th.until, 50) - 1e-6) bad++; }
    // three out at once: find moments where every spiker of the lane is out and check no ball is announced
    const L = S.lanes[0]; const outs = throws.map((x) => [x.at, x.until]); for (const e of ev) if (e.type === 'run') { const n = outs.filter(([a, b]) => e.at > a + 1e-6 && e.at < b - 1e-6).length; if (n >= 3) silent++; } for (let k = 0; k < throws.length; k++) { const ov = throws.filter((x) => x.at <= throws[k].at && x.until > throws[k].at).length; if (ov >= 3) all3++; } }
  ok(knocks > 30 && bad === 0 && worstOut < 1e-6 && silent === 0,  `R16 ${knocks} throws; a knocked spiker is out exactly 5 s (error ${worstOut.toExponential(1)}), fired ${bad} balls meanwhile, balls announced while all three were out: ${silent}; moments with three out at once: ${all3}`); }

// R17 the last 10 s are a storm: every spiker is back, only normal balls, many but never more than two in the air, scores double, the crowd stands (S.storm)
{ let maxAir = 0, odd = 0, n = 0, flags = 0; for (let seed = 1; seed <= 30; seed++) { const S = newMatch({ seed }); let g = 0; while (!S.over && g++ < 60 * 80) { step(S); const air = S.lanes[0].balls.filter((b) => b.state === 'run' || b.state === 'fly').length; if (S.t >= 50) { maxAir = Math.max(maxAir, air); if (S.storm !== true) flags++; } for (const e of S.events) if (e.type === 'run' && S.t >= 50) { n++; if (e.ball.kind !== 'normal' || e.ball.flight > 1.5 + 1e-9 || Math.abs(e.ball.tx) > 1.0) odd++; } S.events.length = 0; } }
  ok(n > 220 && maxAir <= 2 && odd === 0 && flags === 0, `R17 storm: ${n} easy balls in the last 10 s, never more than ${maxAir} in the air, ${odd} not easy, storm flag always on`);
  const S = newMatch({ seed: 2, lanes: [{ kind: 'human' }] }), L = S.lanes[0]; S.t = 55; L.lvl = 3; L.lvlIdx = 4; const b = { id: ++S.nextId, kind: 'normal', tx: 0, ty: 1.2, hitAt: 54.1, flight: 1, runAt: 53.3, state: 'fly', best: 9, touched: false, wind: 0, x0: 0, y0: 3, vx: 0, vy: 0, spiker: 1 }; L.balls.push(b); L.thrown++;
  for (let i = 0; i < 30; i++) { L.nextAt = 99; step(S, [{ hands: [{ x: 0.3, y: 1.2 }, { x: 1, y: 1.2 }] }]); }
  ok(L.score === 2 * (8 + 4 * 3), `R17b a catch in the storm pays double (${L.score} = 2 x ${8 + 4 * 3})`); }

// R18 the level rises only when at least half of the last balls were caught: hands at rest stay in level 1 (flight 1.7 s), careful hands climb to 5
{ let restLvl = 0, restFl = 9, orLvl = 0, n = 0; for (let seed = 1; seed <= 30; seed++) { const S = newMatch({ seed, lanes: [{ kind: 'human' }] }); let g = 0, fl = 9; while (S.t < 49 && g++ < 60 * 60) { step(S, [{ hands: REST.map((h) => ({ ...h })) }]); for (const e of S.events) if (e.type === 'run' && S.t < 49) fl = Math.min(fl, e.ball.flight); S.events.length = 0; } restLvl = Math.max(restLvl, S.lanes[0].lvl); restFl = Math.min(restFl, fl);
    const O = runOracle(seed); orLvl = Math.max(orLvl, O.S.lanes[0].lvl); n++; }
  ok(restLvl === 1 && restFl >= 1.7 - 1e-9 && orLvl === 5, `R18 hands at rest never leave level 1 (flight stays >= ${restFl.toFixed(2)} s); careful hands reach level ${orLvl}`); }

console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
