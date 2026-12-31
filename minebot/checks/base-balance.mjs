// The big rock played by three kinds of player, and by people who trust ONE building. node minebot/checks/base-balance.mjs [seeds=60] [level=0]
import {STARTER, step, save as saveFor} from '../game.js';
import * as B from '../base.js';
const N = +process.argv[2] || 60, LVL = +process.argv[3] || 0;
const c = (x) => x.map(([a, b]) => ({c: a, a: b}));
const FIGHT = c([['enemy_near', 'SHOOT'], ['hull_low', 'REPAIR'], ['wave_soon', 'GUARD'], ['cargo_full', 'SELL'], ['can_improve', 'IMPROVE'], ['always', 'MINE']]);
// every = seconds between two looks at the base; slip = how often the look leads to nothing
export const PLAYERS = {
  weak: {rules: STARTER, every: 9, slip: 0.45, kinds: ['gun', 'gun', 'wall'], sites: ['home'], pulse: 0.15, fixAt: 0.9, rails: [], improve: []},
  normal: {rules: c([['enemy_near', 'SHOOT'], ['hull_low', 'REPAIR'], ['cargo_full', 'SELL'], ['can_improve', 'IMPROVE'], ['always', 'MINE']]), every: 9, slip: 0.5, top: 1, kinds: ['wall', 'gun', 'gun', 'mortar', 'trap', 'lamp'], sites: ['home', 'silver'], pulse: 0.5, fixAt: 0.75, rails: ['silver'], improve: ['drill', 'cargo']},
  // quick: taps everything that is green within a second and a half, no plan at all, digs elsewhere only when the yellow button says so (the touch runs in the browser play like this)
  quick: {rules: STARTER, every: 1.4, slip: 0, kinds: ['gun', 'wall', 'mortar', 'trap', 'lamp', 'dome'], sites: ['home'], pulse: 1, fixAt: 0.5, rails: [], improve: ['drill', 'cargo']},
  strong: {rules: FIGHT, every: 2.5, slip: 0.08, kinds: ['gun', 'wall', 'mortar', 'gun', 'trap', 'lamp', 'dome'], sites: ['home', 'silver', 'ruby', 'wreck'], pulse: 0.95, fixAt: 0.45, rails: ['silver', 'ruby', 'wreck'], improve: ['drill', 'cargo', 'second', 'tracks'], ahead: true},
};
const only = (k) => ({...PLAYERS.strong, kinds: Array.isArray(k) ? k : [k]});
export const ONE = {'guns only': only('gun'), 'walls only': only('wall'), 'mortars only': only('mortar'), 'traps only': only(['trap', 'lamp']), 'no walls': only(['gun', 'mortar', 'gun', 'trap', 'lamp', 'dome']), 'no guns': only(['wall', 'mortar', 'trap', 'lamp', 'dome'])};
export function play(P, seed, lvl = LVL, log, perks = {}, ease = 0, each, far = false) {
  const w = B.createBig(seed, lvl, perks, ease), r = (() => { let a = seed * 7919 + 5; return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; })(); let next = 6;
  for (let i = 0; i < 40000 && !w.over; i++) {
    step(w, P.rules); if (each) each(w); if (far && w.over === 'won' && B.goOn(w)) w.half = {t: w.t, pay: B.worth(w)}; if (w.t < next) continue; next = w.t + P.every * (0.7 + 0.6 * r()); if (r() < P.slip) continue;
    const g = w.big, S = g.stock, fight = w.pirates.length > 0, near = w.pirates.filter((p) => B.sideAt(p) >= 0 && Math.hypot(p.x - 100, p.y - 200) < 230).length;
    if (near > 2 && g.pulse >= 1 && r() < P.pulse) B.pulse(w);
    // mends when the worst machine (or the wall, or the dome) is below what this player still puts up with
    let worst = w.base.hull / g.max; for (const q of g.sides) for (const k in q) for (const b of q[k]) if (b) worst = Math.min(worst, b.hp / b.max + (k === 'wall' ? 0.15 : 0)); if (1 - worst > P.fixAt && S.copper > 6) B.repair(w);
    if (!w.saving && !fight) { const o = P.improve.find((k) => !w.bot[k]); if (o && (g.on || o === 'drill' || w.wave >= 3)) saveFor(w, o); }
    const hold = P.ahead && w.saving && !fight && w.wave > 0 && (g.on ? w.wave < 9 : w.wave < 3) && B.warnIn(w) > 14, spare = (cost) => !hold || Object.keys(cost).every((k) => S[k] - cost[k] >= (B.BIGPRICE[w.saving][k] || 0));   // a good player saves for the robot while it is quiet
    // rails first when the place is wanted
    for (const z of P.rails) if (!g.rails[z] && (g.on || z === 'silver') && (w.wave >= (z === 'silver' ? 1 : z === 'ruby' ? 4 : 5)) && !fight) B.layRail(w, z);
    // build for the sides that come next
    const fronts = fight ? [B.threat(w)] : w.wave >= B.lastOf(w) ? [] : P.ahead || B.warnIn(w) < 12 || !w.wave ? B.planOf(w, w.wave + 1).map((x) => x.side) : B.planOf(w, w.wave).map((x) => x.side);
    let did = 0; for (const s of fronts) for (let pass = 0; pass <= (P.top ?? 2) && did < 2; pass++) for (const k of P.kinds) { if (did >= 2) break; if (k === 'lamp' && !P.ahead && w.wave < 7) continue; const n = B.nextOf(w, k, s); if (!n || n.lvl !== (k === 'dome' ? n.lvl : pass) || (k === 'dome' && w.wave < 3) || !spare(n.cost)) continue; if (B.afford(w, n.cost)) { B.build(w, k, s); did++; } }
    // the yellow button: it sends the robot for the ore every step is waiting for
    if (B.canSend(w)) B.sendFor(w);
    // where to dig: what is short
    if (P.sites.length > 1 && !g.errand && Math.hypot(w.drone.x - 100, w.drone.y - 200) < 140) {   // a trip under way is not turned round
      const want = {copper: P.ahead ? 45 : 70, silver: P.ahead ? 60 : 40, ruby: P.sites.includes('ruby') && w.wave >= 4 && g.on && w.bot.drill ? 40 : 0, core: P.sites.includes('wreck') && g.on && w.wave >= 5 && w.wave < 11 && g.dug.core < 9 ? 6 : 0}, where = {copper: 'home', silver: 'silver', ruby: 'ruby', core: 'wreck'};
      let best = 'copper', bs = 9; for (const k in want) if (want[k] && P.sites.includes(where[k])) { const q = S[k] / want[k]; if (q < bs) { bs = q; best = k; } }
      if (w.wave === 0 && S.copper < 40) best = 'copper'; B.setSite(w, where[best]);
    }
  }
  if (log) log(w); return w;
}
const pct = (x) => String(Math.round(x * 100)).padStart(3) + '%', med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
export function table(set, o = {}) { const out = {}; for (const [n, P] of Object.entries(set)) { const ws = Array.from({length: N}, (_, i) => play(P, i + 1, LVL, null, o.perks || {}, 0, null, !!o.far)), cl = ws.map((w) => w.big.cleared || 0);
  out[n] = {win: ws.filter((w) => w.over === 'won').length / N, six: ws.filter((w) => w.over === 'won' || w.big.on).length / N, med: med(cl), min: Math.min(...cl), past2: cl.filter((x) => x >= 2).length / N, minutes: med(ws.map((w) => w.t)) / 60, sent: ws.reduce((a, w) => a + (w.big.steps || 0), 0) / N};
  console.log(n.padEnd(14), 'won', pct(out[n].win), ' waves beaten: median', String(out[n].med).padStart(2), 'lowest', String(out[n].min).padStart(2), 'highest', String(Math.max(...cl)).padStart(2), ' past wave 2', pct(out[n].past2), ' minutes', out[n].minutes.toFixed(1), ' steps paid by the yellow button', out[n].sent.toFixed(1), ...(o.far ? [' of those past wave 6:', pct(out[n].win / Math.max(0.01, out[n].six))] : [])); } return out; }
if (process.argv[1].endsWith('base-balance.mjs')) {
  const a = table(PLAYERS), b = table(ONE); let bad = 0; const ok = (v, m) => { console.log((v ? 'ok   ' : 'FAIL ') + m); if (!v) bad++; };
  ok(a.weak.past2 >= 0.9, 'a weak player beats the first two waves'); ok(a.weak.win < 0.05 && a.weak.med < a.normal.med, 'and does not win');
  ok(a.normal.med >= 4 && a.normal.med <= 5, 'a normal player beats 4 or 5 of the 6 waves in a first run'); ok(a.normal.win <= 0.3, 'and wins less than one first run in three');
  const top = Math.max(a.strong.win, a.quick.win); ok(top >= 0.2 && top <= 0.95, 'the better of the planner and the quick tapper can win a first run, not every time'); for (const k of ['guns only', 'walls only', 'mortars only', 'traps only']) ok(b[k].win <= 0.1, k + ' does not win'); if (!LVL) ok(b['no walls'].win < a.strong.win && b['no guns'].win < a.strong.win, 'leaving a building out costs wins');   // on the night side the cloaked climb walls, so there the lamp carries that weight
  console.log('going on to wave 12, with five workshop steps:'); const f = table({normal: PLAYERS.normal, strong: PLAYERS.strong}, {far: true, perks: {crate: 1, hull: 1, crew: 1, ammo: 1, plan: 1}}); ok(f.strong.win >= 0.15 && f.strong.win <= 0.9, 'the second Captain is the harder one, and he can be beaten');
  process.exit(bad ? 1 : 0);
}
