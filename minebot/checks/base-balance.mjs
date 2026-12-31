// The big rock played by three kinds of player, and by people who trust ONE building. node minebot/checks/base-balance.mjs [seeds=60] [level=0]
import {STARTER, step, save as saveFor} from '../game.js';
import * as B from '../base.js';
const N = +process.argv[2] || 60, LVL = +process.argv[3] || 0;
const c = (x) => x.map(([a, b]) => ({c: a, a: b}));
const GUARDS = c([['wave_soon', 'GUARD'], ['enemy_near', 'SHOOT'], ['hull_low', 'REPAIR'], ['cargo_full', 'SELL'], ['always', 'MINE']]);
const FIGHT = c([['wave_soon', 'GUARD'], ['enemy_near', 'SHOOT'], ['hull_low', 'REPAIR'], ['cargo_full', 'SELL'], ['can_improve', 'IMPROVE'], ['always', 'MINE']]);
// every = seconds between two looks at the base; slip = how often the look leads to nothing
export const PLAYERS = {
  // heed = how often a look follows the advice line (needs() in base.js) before anything else; learn = the wave from which the robot was taught to guard (the card with the button comes in wave 2)
  weak: {rules: STARTER, every: 9, slip: 0.45, heed: 0.5, learn: 4, kinds: ['gun', 'gun', 'wall'], sites: ['home'], pulse: 0.15, fixAt: 0.9, rails: [], improve: []},
  normal: {rules: c([['enemy_near', 'SHOOT'], ['hull_low', 'REPAIR'], ['cargo_full', 'SELL'], ['can_improve', 'IMPROVE'], ['always', 'MINE']]), every: 9, slip: 0.5, heed: 0.9, learn: 2, top: 1, kinds: ['wall', 'gun', 'gun', 'mortar', 'trap', 'lamp'], sites: ['home', 'silver'], pulse: 0.5, fixAt: 0.75, rails: ['silver'], improve: ['drill', 'cargo']},
  // quick: taps everything that is green within a second and a half, no plan at all, reads nothing, digs elsewhere only when the yellow button says so (the touch runs in the browser play like this)
  quick: {touch: true, rules: STARTER, every: 1.4, slip: 0, heed: 0, learn: 2, kinds: ['gun', 'wall', 'mortar', 'trap', 'lamp', 'dome'], sites: ['home'], pulse: 1, fixAt: 0.5, rails: [], improve: ['drill', 'cargo']},
  strong: {rules: FIGHT, every: 2.5, slip: 0.08, heed: 1, kinds: ['gun', 'wall', 'mortar', 'gun', 'trap', 'lamp', 'dome'], sites: ['home', 'silver', 'ruby', 'wreck'], pulse: 0.95, fixAt: 0.45, rails: ['silver', 'ruby', 'wreck'], improve: ['drill', 'cargo', 'second', 'tracks'], ahead: true},
};
// random: the critic's robot (L110): taps the lit buttons and buys any tile it can pay, whichever, on the side the game proposes; glow = up to which wave the tile the advice names is lit
PLAYERS.random = {...PLAYERS.quick, every: 0.9, any: true, learn: 2, glow: 3};
// the same quick hands, but they follow the advice line: what the plan alone is worth
PLAYERS.advised = {...PLAYERS.quick, heed: 1};
export const rulesOf = (P, w) => (P.learn && w.wave >= P.learn ? (P.improve.length > 1 && (P.heed || P.touch) ? FIGHT : GUARDS) : P.rules);
const only = (k) => ({...PLAYERS.strong, strict: true, kinds: Array.isArray(k) ? k : [k]});
export const ONE = {'guns only': only('gun'), 'walls only': only('wall'), 'mortars only': only('mortar'), 'traps only': only(['trap', 'lamp']), 'no walls': only(['gun', 'mortar', 'gun', 'trap', 'lamp', 'dome']), 'no guns': only(['wall', 'mortar', 'trap', 'lamp', 'dome'])};
export function play(P, seed, lvl = LVL, log, perks = {}, ease = 0, each, far = false) {
  const w = B.createBig(seed, lvl, perks, ease), r = (() => { let a = seed * 7919 + 5; return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; })(); let next = 6;
  for (let i = 0; i < 40000 && !w.over; i++) {
    step(w, rulesOf(P, w)); if (each) each(w); if (far && w.over === 'won' && B.goOn(w)) w.half = {t: w.t, pay: B.worth(w)}; if (w.t < next) continue; next = w.t + P.every * (0.7 + 0.6 * r()); if (r() < P.slip) continue;
    const g = w.big, S = g.stock, fight = w.pirates.length > 0, near = w.pirates.filter((p) => B.sideAt(p) >= 0 && Math.hypot(p.x - 100, p.y - 200) < 230).length;
    if (near > 2 && g.pulse >= 1 && r() < P.pulse) B.pulse(w);
    // quick hands on the glass (what the touch robot in the browser does): the big button when the dome is in danger, REPAIR as soon as something is really broken
    if (P.touch) { if (w.base.hull < g.max * 0.5) w.sos = true; else if (w.base.hull > g.max * 0.58 || !fight) w.sos = false; const q = w.sos && B.rescue(w)[0]; if (q) { if (q.do === 'fix') B.repair(w); else if (q.do === 'pulse') B.pulse(w); else if (q.do === 'home') g.recall = w.t + 12; else B.build(w, q.do); } if (B.damage(w) > 70 && S.copper > 8) B.repair(w); }
    // mends when the worst machine (or the wall, or the dome) is below what this player still puts up with
    let worst = w.base.hull / g.max; for (const q of g.sides) for (const k in q) for (const b of q[k]) if (b) worst = Math.min(worst, b.hp / b.max + (k === 'wall' ? 0.15 : 0)); if (1 - worst > P.fixAt && S.copper > 6) B.repair(w);
    if (!w.saving && !fight) { const o = P.improve.find((k) => !w.bot[k]); if (o && (g.on || o === 'drill' || w.wave >= 3)) saveFor(w, o); }
    const hold = P.ahead && w.saving && !B.needs(w).length && !fight && w.wave > 0 && (g.on ? w.wave < 9 : w.wave < 3) && B.warnIn(w) > 14, spare = (cost) => !hold || Object.keys(cost).every((k) => S[k] - cost[k] >= (B.BIGPRICE[w.saving][k] || 0));   // a good player saves for the robot while it is quiet
    // rails first when the place is wanted
    for (const z of P.rails) if (!g.rails[z] && (g.on || z === 'silver') && (w.wave >= (z === 'silver' ? 1 : z === 'ruby' ? 4 : 5)) && !fight) B.layRail(w, z);
    // build for the sides that come next
    const fronts = fight ? [B.threat(w)] : w.wave >= B.lastOf(w) ? [] : P.ahead || B.warnIn(w) < 12 || !w.wave ? B.planOf(w, w.wave + 1).map((x) => x.side) : B.planOf(w, w.wave).map((x) => x.side);
    let did = 0, kept = null; if (!fight && r() < (P.heed || 0)) for (const q of B.needs(w)) { if (P.strict && !P.kinds.includes(q.kind)) continue; const n = B.nextOf(w, q.kind, q.side); if (B.afford(w, n.cost)) { B.build(w, q.kind, q.side); did++; } else { kept = n.cost; } break; }
    if (P.glow && !fight && w.wave < P.glow) { const q = B.needs(w).find((o) => o.foe); if (q && q.side === B.frontOf(w) && B.afford(w, B.nextOf(w, q.kind, q.side).cost)) { B.build(w, q.kind, q.side); did++; } }
    if (P.any && !did && !P.idle) { const can = ['gun', 'wall', 'mortar', 'trap', 'lamp', 'dome'].filter((k) => { if (k === 'mortar' && w.wave < 1 || k === 'trap' && w.big.cleared !== undefined && (w.big.cleared || 0) < 2 || k === 'lamp' && !B.LV(w).dark && (w.big.cleared || 0) < 6 || k === 'dome' && (w.big.cleared || 0) < 3) return false; const n = B.nextOf(w, k, B.frontOf(w)); return n && B.afford(w, n.cost); }); if (can.length) B.build(w, can[Math.floor(r() * can.length)]); }
    for (const s of P.any ? [] : P.heed ? fronts : [B.frontOf(w)]) for (let pass = 0; pass <= (P.top ?? 2) && did < 2; pass++) for (const k of P.kinds) { if (did >= 2) break; if (k === 'lamp' && !P.ahead && w.wave < (B.LV(w).dark ? 1 : 7)) continue; const n = B.nextOf(w, k, s); if (!n || n.lvl !== (k === 'dome' ? n.lvl : pass) || (k === 'dome' && w.wave < 3) || !spare(n.cost) || kept && Object.keys(n.cost).some((o) => kept[o] && S[o] - n.cost[o] < kept[o])) continue; if (B.afford(w, n.cost)) { B.build(w, k, s); did++; } }
    // the yellow button: it sends the robot for the ore every step is waiting for
    if (B.canSend(w)) B.sendFor(w);
    // where to dig: what is short
    if (P.sites.length > 1 && !g.errand && Math.hypot(w.drone.x - 100, w.drone.y - 200) < 140) {   // a trip under way is not turned round
      // digs what the next few things on the plan cost and the store does not have, and copper when it has all of it
      const plan = {copper: 30, silver: 0}; for (const q of B.needs(w).slice(0, 3)) { const n = B.nextOf(w, q.kind, q.side); for (const k in n.cost) plan[k] = (plan[k] || 0) + n.cost[k]; } if (!plan.silver) plan.silver = 16;
      const want = {copper: plan.copper, silver: plan.silver, ruby: P.sites.includes('ruby') && w.wave >= 4 && g.on && w.bot.drill ? 40 : 0, core: P.sites.includes('wreck') && g.on && w.wave >= 5 && w.wave < 11 && g.dug.core < 9 ? 6 : 0}, where = {copper: 'home', silver: 'silver', ruby: 'ruby', core: 'wreck'};
      let best = 'copper', bs = 1; for (const k in want) if (want[k] && P.sites.includes(where[k])) { const q = S[k] / want[k]; if (q < bs) { bs = q; best = k; } }
      if (w.wave === 0 && S.copper < 40) best = 'copper'; B.setSite(w, where[best]);
    }
  }
  if (log) log(w); return w;
}
const pct = (x) => String(Math.round(x * 100)).padStart(3) + '%', med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
export function table(set, o = {}) { const out = {}; for (const [n, P] of Object.entries(set)) { const ws = Array.from({length: N}, (_, i) => play(P, i + 1, LVL, null, o.perks || {}, 0, null, !!o.far)), cl = ws.map((w) => w.big.cleared || 0);
  out[n] = {win: ws.filter((w) => w.over === 'won').length / N, six: ws.filter((w) => w.over === 'won' || w.big.on).length / N, med: med(cl), min: Math.min(...cl), past2: cl.filter((x) => x >= 2).length / N, on: med([...ws.filter((w) => w.big.on).map((w) => w.big.cleared), 0]), minutes: med(ws.map((w) => w.t)) / 60, sent: ws.reduce((a, w) => a + (w.big.steps || 0), 0) / N};
  console.log(n.padEnd(14), 'won', pct(out[n].win), ' waves beaten: median', String(out[n].med).padStart(2), 'lowest', String(out[n].min).padStart(2), 'highest', String(Math.max(...cl)).padStart(2), ' past wave 2', pct(out[n].past2), ' minutes', out[n].minutes.toFixed(1), ' steps paid by the yellow button', out[n].sent.toFixed(1), ...(o.far ? [' of those past wave 6:', pct(out[n].win / Math.max(0.01, out[n].six))] : [])); } return out; }
if (process.argv[1].endsWith('base-balance.mjs')) {
  const a = table(PLAYERS), b = table(ONE); let bad = 0; const ok = (v, m) => { console.log((v ? 'ok   ' : 'FAIL ') + m); if (!v) bad++; };
  ok(a.weak.past2 >= 0.9, 'a weak player beats the first two waves'); ok(a.weak.win < 0.05 && a.weak.med < a.normal.med, 'and does not win');
  ok(a.normal.med >= 4 && a.normal.med <= 5, 'a normal player beats 4 or 5 of the 6 waves in a first run'); ok(a.normal.win >= 0.1 && a.normal.win <= 0.6, 'and wins some of them');
if (!LVL) ok(a.quick.win >= 0.35 && a.quick.win <= 0.65, 'quick taps without a plan win about half of the first runs'); ok(a.advised.win >= a.quick.win + 0.15, 'the same quick hands win clearly more often when they follow the advice'); if (!LVL) ok(a.random.win <= 0.15 && a.random.win <= a.advised.win - 0.4, 'whoever buys any tile at random mostly loses the first run'); ok(a.strong.win >= a.quick.win + 0.05, 'and a slower planner wins more than quick taps'); ok(a.strong.win <= 0.95, 'and still not every time'); for (const k of ['guns only', 'walls only', 'mortars only', 'traps only']) ok(b[k].win <= 0.1, k + ' does not win'); if (!LVL) ok(b['no walls'].win < a.strong.win && b['no guns'].win < a.strong.win, 'leaving a building out costs wins');   // on the night side the cloaked climb walls, so there the lamp carries that weight
  const kit = (n) => ({crate: n, hull: n, crew: n, ammo: n, plan: n}), two = {normal: PLAYERS.normal, strong: PLAYERS.strong};
  console.log('going on to wave 12, with five workshop steps:'); const f = table(two, {far: true, perks: kit(1)}); console.log('and with ten:'); const h = table(two, {far: true, perks: kit(2)});
  ok(f.normal.on >= 9, 'a normal player who goes on gets to wave 10'); ok(h.normal.win / h.normal.six >= 0.35, 'and with more workshop beats wave 12 in more than a third of them'); ok(f.normal.win / f.normal.six <= 0.5, 'but not at once');
  process.exit(bad ? 1 : 0);
}
