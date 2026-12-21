// Glyphfront headless balance sim. Real Pop Stack boards (puzzle/panel/core.js) feed power to a shared field.
// node sim.mjs --mode ctf2|ctf4|koth4|koth2|turf4 --n 1000 [--set key=val ...] [--strats a,b,c] [--skill] [--json]
import { createRequire } from 'module';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const core = require('../../puzzle/panel/core.js');

export const CFG = {
  W: 19, H: 11, cellTicks: 36, fieldEvery: 4, carryMul: 0.7, sprintMul: 1.8, sprintT: 240,
  stunStrike: 180, stunTrap: 180, stunTag: 120, stunImmune: 120, tagCd: 240, oneFlag: 1, leaderGap: 1, leaderMul: 0.75, needHome: 0, breachT: 300, heistLoss: 1, grabTicks: 90, tagZone: 3, tagRange: 2, homeStrikeCost: 2, strikeRange: 3, strikeCd: 180,
  wallT: 480, trapT: 1200, maxWalls: 2, maxTraps: 2, jamCd: 360, jamCap: 2, flagReturnT: 480,
  cost: { sprint: 1, strike: 2, wall: 2, trap: 1, jam: 4, paint: 3, recall: 4, breach: 6 },
  chainMul: [1, 1.5, 2, 2.5, 3], capColor: 10, capWild: 6, underdog: 1.25, fever: 1.5, feverAt: 7200,
  levelCap: 1, riseScale: 0.4, aiLevel: 2, capWin: 6, timeLimit: 18000, overtimeLimit: 27000, kothTarget: 40, kothTime: 18000, turfTime: 14400,
  overloadStun: 300, overloadLoss: 0.5, wildPerBig: 1,
};
const COL = ['strike', 'sprint', 'wall', 'trap', 'jam']; // color index -> default command
const STRATS = ['rush', 'defend', 'balance', 'harass', 'allin', 'hoard'];
const man = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function makeGame(mode, seed, cfg, strats, levels) {
  const n = mode.endsWith('2') && mode !== 'ctf2' ? 2 : 4;
  const teamsOf2 = mode === 'ctf2' || mode === 'koth2'; // 2v2
  const N = 4;
  const rnd = core.rng(seed * 2654435761 >>> 0 || 1);
  const g = { mode, cfg, N, teams2: teamsOf2, tick: 0, rnd, over: false, winner: -1, walls: [], traps: [], paint: {}, runners: [], boards: [], flags: [], score: new Array(N).fill(0), log: { cmds: 0, lostPower: 0, gotPower: 0, deaths: 0, firstScorer: -1, maxDef: new Array(N).fill(0) }, strats };
  const H = cfg.H, W = cfg.W, my = (H - 1) >> 1;
  const homes = teamsOf2 ? [{ x: 1, y: my }, { x: W - 2, y: my }] : [{ x: 1, y: 1 }, { x: W - 2, y: 1 }, { x: 1, y: H - 2 }, { x: W - 2, y: H - 2 }];
  for (let i = homes.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [homes[i], homes[j]] = [homes[j], homes[i]]; }
  g.homes = homes; g.teamN = homes.length;
  g.obst = new Set(); for (const [x, y] of [[7, 3], [11, 3], [7, 7], [11, 7], [9, 1], [9, 9]]) g.obst.add(x + ',' + y);
  g.center = { x: (W - 1) >> 1, y: my };
  for (let i = 0; i < N; i++) {
    const team = teamsOf2 ? i >> 1 : i, h = homes[team];
    g.boards.push(core.newPlayer(seed * 7919 + i * 104729, i));
    g.runners.push({ id: i, team, x: h.x, y: h.y + (teamsOf2 ? (i & 1 ? 1 : -1) : 0), carry: null, stun: 0, immune: 0, sprint: 0, tagCd: 0, strikeCd: 0, jamCd: 0, acc: 0, stance: 'attack',
      bank: [0, 0, 0, 0, 0], wild: 0, level: levels[i], strat: strats[i], cmds: 0 });
  }
  if (mode === 'ctf4' && cfg.oneFlag) g.flags.push({ team: -1, x: g.center.x, y: g.center.y, home: true, carrier: null, dropT: 0 });
  else if (mode.startsWith('ctf')) homes.forEach((h, t) => g.flags.push({ team: t, x: h.x, y: h.y, home: true, carrier: null, dropT: 0 }));
  g.score = new Array(g.teamN).fill(0);
  g.log.maxDef = new Array(g.teamN).fill(0);
  return g;
}

// ---------- power / commands ----------
function gain(g, r, p) {
  const cfg = g.cfg; let mult = 1;
  if (g.tick >= cfg.feverAt) mult *= cfg.fever;
  const lead = Math.max(...g.score); if (lead - g.score[r.team] >= 1 && lead > 0) mult *= cfg.underdog;
  for (const ev of p.events) {
    if (ev.type !== 'match') continue;
    const cm = cfg.chainMul[Math.min(ev.chain, cfg.chainMul.length) - 1] * mult;
    for (const k of ev.cells) { const c = p.grid[Math.floor(k / 10)][k % 10]; if (!c || c.t < 0) continue;
      const add = cm, room = cfg.capColor - r.bank[c.t]; g.log.gotPower += add;
      if (add > room) { g.log.lostPower += add - room; r.bank[c.t] = cfg.capColor; } else r.bank[c.t] += add; }
    let w = 0; if (ev.n >= 4) w += cfg.wildPerBig; if (ev.chain >= 2) w += ev.chain - 1;
    r.wild = Math.min(cfg.capWild, r.wild + w * mult);
  }
}
const have = (r, c, n) => r.bank[c] + r.wild >= n - 1e-9;
function pay(r, c, n) { const t = Math.min(r.bank[c], n); r.bank[c] -= t; r.wild -= n - t; }
function anyTotal(r) { return r.bank.reduce((a, b) => a + b, 0) + r.wild; }
function payAny(r, n) { for (let i = 0; i < 5 && n > 1e-9; i++) { const t = Math.min(r.bank[i], n); r.bank[i] -= t; n -= t; } if (n > 1e-9) r.wild -= n; }
const blocked = (g, x, y) => x < 0 || y < 0 || x >= g.cfg.W || y >= g.cfg.H || g.obst.has(x + ',' + y) || g.walls.some(w => w.x === x && w.y === y);
function enemies(g, r) { return g.runners.filter(e => e.team !== r.team).sort((a, b) => ((a.id - r.id + 4) % 4) - ((b.id - r.id + 4) % 4)); }
function nearestEnemy(g, r, rng = 99) { let b = null, bd = rng + 1; for (const e of enemies(g, r)) { const d = man(e, r); if (d < bd) { bd = d; b = e; } } return b; }
function stun(g, e, t) { if (e.immune > 0 || e.stun > 0 || e.breach > 0) return false; e.stun = t; if (g.mode.startsWith('koth')) { const h = g.homes[e.team]; e.x = h.x; e.y = h.y; } e.immune = t + g.cfg.stunImmune; e.acc = 0; drop(g, e); return true; }
const fh = (g, f) => f.team < 0 ? g.center : g.homes[f.team];
function drop(g, e) { if (e.carry) { const f = e.carry; f.carrier = null; f.home = false; f.x = e.x; f.y = e.y; f.dropT = g.cfg.flagReturnT; e.carry = null; } }

function cmd(g, r, name, a) {
  const cfg = g.cfg, cost = cfg.cost[name]; if (r.stun > 0) return false;
  const c = { strike: 0, sprint: 1, wall: 2, trap: 3, paint: 3, jam: 4 }[name];
  if (name === 'breach') { if (r.breach > 0 || anyTotal(r) < cost) return false; payAny(r, cost); r.breach = cfg.breachT; r.sprint = cfg.breachT; }
  else if (name === 'recall') { if (anyTotal(r) < cost) return false; const h = g.homes[r.team]; payAny(r, cost); drop(g, r); r.x = h.x; r.y = h.y; }
  else if (name === 'convert') { if (r.bank[a] < 3) return false; r.bank[a] -= 3; r.wild = Math.min(cfg.capWild, r.wild + 1); }
  else {
    let cst = cost; if (name === 'strike' && g.mode.startsWith('ctf') && man(r, g.homes[r.team]) <= cfg.tagZone) cst = Math.min(cost, cfg.homeStrikeCost);
    if (!have(r, c, cst)) return false;
    if (name === 'strike') { if (r.strikeCd > 0) return false; const e = nearestEnemy(g, r, cfg.strikeRange); if (!e || e.immune > 0) return false; pay(r, c, cst); stun(g, e, cfg.stunStrike); r.strikeCd = cfg.strikeCd; }
    else if (name === 'sprint') { if (r.sprint > 0) return false; pay(r, c, cost); r.sprint = cfg.sprintT; }
    else if (name === 'wall') { const cells = []; for (let k = -1; k <= 1; k++) { const x = a.x + (a.vert ? 0 : k), y = a.y + (a.vert ? k : 0);
        if (blocked(g, x, y) || g.homes.some(h => h.x === x && h.y === y) || g.runners.some(q => q.x === x && q.y === y)) continue; cells.push({ x, y }); }
      if (!cells.length) return false; pay(r, c, cost); const mine = g.walls.filter(w => w.owner === r.id); const ids = [...new Set(mine.map(w => w.gid))];
      if (ids.length >= cfg.maxWalls) g.walls = g.walls.filter(w => !(w.owner === r.id && w.gid === ids[0]));
      const gid = g.tick; for (const q of cells) g.walls.push({ ...q, t: cfg.wallT, owner: r.id, gid }); }
    else if (name === 'trap') { if (g.traps.filter(t => t.owner === r.id).length >= cfg.maxTraps) g.traps.shift(); pay(r, c, cost); g.traps.push({ x: a.x, y: a.y, team: r.team, owner: r.id, t: cfg.trapT }); }
    else if (name === 'paint') { pay(r, c, cost); for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) if (Math.abs(dx) + Math.abs(dy) <= 2 && !blocked(g, r.x + dx, r.y + dy)) g.paint[(r.x + dx) + ',' + (r.y + dy)] = r.team; }
    else if (name === 'jam') { if (r.jamCd > 0) return false; const t = a; if (!t || g.boards[t.id].incoming.length >= cfg.jamCap) return false; pay(r, c, cost); g.boards[t.id].incoming.push({ w: 6, h: 1, why: 'jam' }); r.jamCd = cfg.jamCd; }
  }
  r.cmds++; g.log.cmds++; return true;
}

// ---------- movement ----------
function bfs(g, from, goalFn) {
  const W = g.cfg.W, H = g.cfg.H, prev = new Map(), q = [from], key = (x, y) => y * W + x; prev.set(key(from.x, from.y), -1);
  for (let i = 0; i < q.length; i++) { const c = q[i]; if (goalFn(c.x, c.y) && i > 0) { let k = key(c.x, c.y), step = c; while (prev.get(k) !== -1 && prev.get(prev.get(k)) !== -1) { k = prev.get(k); } return { x: k % W, y: (k / W) | 0 }; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c.x + dx, y = c.y + dy; if (blocked(g, x, y) || prev.has(key(x, y))) continue; prev.set(key(x, y), key(c.x, c.y)); q.push({ x, y }); } }
  return null;
}
function goalFor(g, r) {
  const m = g.mode, home = g.homes[r.team] || g.center;
  if (m.startsWith('ctf')) {
    if (r.carry) return home;
    if (g.flags[0] && g.flags[0].team < 0) { const f = g.flags[0]; if (f.carrier) { if (f.carrier.team === r.team) return home; return (r.stance === 'attack' || man(f.carrier, home) <= 6) ? { x: f.carrier.x, y: f.carrier.y } : home; }
      return (r.stance === 'attack' || man(f, home) <= 5) ? { x: f.x, y: f.y } : home; }
    if (r.stance === 'defend') { const cf = g.flags[r.team]; if (cf && !cf.home) return cf.carrier ? { x: cf.carrier.x, y: cf.carrier.y } : { x: cf.x, y: cf.y };
      const e = nearestEnemy(g, r, 5); if (e && man(e, home) <= 5) return { x: e.x, y: e.y }; return { x: home.x + Math.sign(g.center.x - home.x) * 1, y: home.y + Math.sign(g.center.y - home.y) }; }
    let best = null, bd = 1e9; for (const f of g.flags) { if (f.team === r.team || f.carrier) continue; const d = man(f, r); if (d < bd) { bd = d; best = f; } }
    if (best) return { x: best.x, y: best.y };
    const cf = g.flags.find(f => f.carrier && f.carrier.team === r.team); return cf ? { x: cf.carrier.x, y: cf.carrier.y } : home;
  }
  if (m.startsWith('koth')) { if (r.stance === 'defend') { const e = nearestEnemy(g, r, 99); return e ? { x: e.x, y: e.y } : g.center; } return g.center; }
  return null; // turf handled in move
}
function moveRunner(g, r, dt) {
  const cfg = g.cfg; if (r.stun > 0) { r.grab = null; return; }
  if (r.grab) { const f = r.grab; if (f.carrier || r.x !== f.x || r.y !== f.y) { r.grab = null; } else { r.grabT -= dt; if (r.grabT <= 0) { f.carrier = r; f.home = false; r.carry = f; r.grab = null; } return; } }
  const others = Math.max(...g.score.filter((_, t) => t !== r.team)); const lm = g.score[r.team] - others >= cfg.leaderGap ? cfg.leaderMul : 1;
  r.acc += dt * (r.sprint > 0 ? cfg.sprintMul : 1) * (r.carry ? cfg.carryMul : 1) * lm;
  while (r.acc >= cfg.cellTicks) {
    r.acc -= cfg.cellTicks; let nx;
    if (g.mode === 'turf4') nx = bfs(g, r, (x, y) => g.paint[x + ',' + y] !== r.team);
    else { const goal = goalFor(g, r); if (!goal || (goal.x === r.x && goal.y === r.y)) { r.acc = 0; break; } nx = bfs(g, r, (x, y) => x === goal.x && y === goal.y); }
    if (!nx) { r.acc = 0; break; }
    r.x = nx.x; r.y = nx.y; arrive(g, r); if (r.stun > 0) break;
  }
}
function arrive(g, r) {
  if (g.mode === 'turf4') g.paint[r.x + ',' + r.y] = r.team;
  const ti = g.traps.findIndex(t => t.x === r.x && t.y === r.y && t.team !== r.team);
  if (ti >= 0) { g.traps.splice(ti, 1); stun(g, r, g.cfg.stunTrap); return; }
  if (!g.mode.startsWith('ctf')) return;
  for (const f of g.flags) { if (f.carrier || f.x !== r.x || f.y !== r.y) continue;
    if (f.team !== r.team && !r.carry) { r.grab = f; r.grabT = g.tick >= g.cfg.feverAt ? g.cfg.grabTicks / 3 : g.cfg.grabTicks; }
    else if (f.team === r.team && !f.home) { f.x = fh(g, f).x; f.y = fh(g, f).y; f.home = true; } }
  const h = g.homes[r.team]; if (r.carry && r.x === h.x && r.y === h.y && (!g.cfg.needHome || !g.flags[r.team] || g.flags[r.team].home)) { const f = r.carry; f.carrier = null; f.home = true; f.x = fh(g, f).x; f.y = fh(g, f).y; r.carry = null; scorePt(g, r.team, 1); if (g.cfg.heistLoss && f.team >= 0) g.score[f.team] = Math.max(0, g.score[f.team] - g.cfg.heistLoss); }
}
function scorePt(g, team, v) { if (g.log.firstScorer < 0) g.log.firstScorer = team; g.score[team] += v; }

function fieldStep(g, dt) {
  const cfg = g.cfg;
  for (const r of g.runners) { for (const k of ['stun', 'immune', 'sprint', 'breach', 'tagCd', 'strikeCd', 'jamCd']) if (r[k] > 0) r[k] = Math.max(0, r[k] - dt); }
  for (const w of g.walls) w.t -= dt; g.walls = g.walls.filter(w => w.t > 0);
  for (const t of g.traps) t.t -= dt; g.traps = g.traps.filter(t => t.t > 0);
  for (const f of g.flags) if (!f.home && !f.carrier) { f.dropT -= dt; if (f.dropT <= 0) { f.x = fh(g, f).x; f.y = fh(g, f).y; f.home = true; } }
  for (const r of g.runners) moveRunner(g, r, dt);
  if (g.mode.startsWith('ctf')) for (const r of g.runners) { // home-turf tag
    const h = g.homes[r.team]; if (r.stun > 0 || r.tagCd > 0 || man(r, h) > cfg.tagZone) continue;
    const e = enemies(g, r).find(e => man(e, r) <= (g.tick >= cfg.feverAt ? 0 : cfg.tagRange) && e.stun <= 0 && e.immune <= 0); if (e) { stun(g, e, cfg.stunTag); r.tagCd = cfg.tagCd; } }
  if (g.mode.startsWith('koth')) { const inz = g.runners.filter(r => r.stun <= 0 && Math.max(Math.abs(r.x - g.center.x), Math.abs(r.y - g.center.y)) <= 2);
    const ts = new Set(inz.map(r => r.team)); if (ts.size === 1) scorePt(g, [...ts][0], dt / 60); }
  // deficit tracking
  const mx = Math.max(...g.score); g.score.forEach((s, t) => { g.log.maxDef[t] = Math.max(g.log.maxDef[t], mx - s); });
  // end conditions
  const m = g.mode, T = g.tick;
  const lead = () => { const mx = Math.max(...g.score), w = g.score.map((s, i) => s === mx ? i : -1).filter(i => i >= 0); return w.length === 1 ? w[0] : -1; };
  if (m.startsWith('ctf')) { const mx = Math.max(...g.score); if (mx >= cfg.capWin) { g.over = true; g.winner = lead(); }
    else if (T >= cfg.timeLimit) { if (mx > 0 && lead() >= 0) { g.over = true; g.winner = lead(); g.timeout = true; } else if (T >= cfg.overtimeLimit) { g.over = true; g.winner = -1; g.timeout = true; } } }
  else if (m.startsWith('koth')) { if (Math.max(...g.score) >= cfg.kothTarget) { g.over = true; g.winner = lead(); } else if (T >= cfg.kothTime) { g.over = true; g.winner = lead(); g.timeout = true; } }
  else if (T >= cfg.turfTime) { g.over = true; g.timeout = true; const cnt = new Array(g.teamN).fill(0); for (const k in g.paint) cnt[g.paint[k]]++; g.score = cnt; g.winner = (() => { const mx = Math.max(...cnt), w = cnt.map((s, i) => s === mx ? i : -1).filter(i => i >= 0); return w.length === 1 ? w[0] : -1; })(); }
  if (g.mode === 'turf4' && !g.over && T % 600 === 0) { const cnt = new Array(g.teamN).fill(0); for (const k in g.paint) cnt[g.paint[k]]++; g.score = cnt; const mx = Math.max(...cnt); cnt.forEach((s, t) => { g.log.maxDef[t] = Math.max(g.log.maxDef[t], mx - s); }); }
}

// ---------- bots ----------
function homeCell(g, r) { const h = g.mode.startsWith('ctf') ? g.homes[r.team] : g.center; return h; }
function approach(g, h) { return { x: h.x + Math.sign(g.center.x - h.x) * 2, y: h.y + (h.x === g.center.x ? 0 : 0) }; }
const RULES = {
  strikeOff: (g, r) => { const e = nearestEnemy(g, r, g.cfg.strikeRange); if (!e) return; if (r.carry || g.mode !== 'ctf2' && g.mode !== 'ctf4' || r.stance === 'attack') cmd(g, r, 'strike'); },
  strikeDef: (g, r) => { const h = homeCell(g, r), e = nearestEnemy(g, r, g.cfg.strikeRange); if (e && (man(e, h) <= 5 || e.carry)) cmd(g, r, 'strike'); },
  sprintRun: (g, r) => { const goal = goalFor(g, r); if (goal && man(goal, r) >= (r.carry ? 5 : 7)) cmd(g, r, 'sprint'); },
  wallHome: (g, r) => { if (!g.mode.startsWith('ctf') && g.mode !== 'koth2' && g.mode !== 'koth4') return; const h = homeCell(g, r), e = nearestEnemy(g, r, 7); if (e || r.bank[2] >= g.cfg.capColor - 1) cmd(g, r, 'wall', { ...approach(g, h), vert: true }); },
  trapHome: (g, r) => { const h = homeCell(g, r); if (g.mode === 'turf4') return cmd(g, r, 'paint'); const e = nearestEnemy(g, r, 8); if (e || r.bank[3] >= g.cfg.capColor - 1) cmd(g, r, 'trap', { x: h.x + Math.sign(g.center.x - h.x), y: h.y }); },
  jamOpp: (g, r) => { const opp = enemies(g, r); let t = opp.find(e => e.carry) || opp.sort((a, b) => g.score[b.team] - g.score[a.team])[0]; cmd(g, r, 'jam', t); },
  breachGo: (g, r) => { if (r.stance !== 'attack' || r.breach > 0) return; const goal = goalFor(g, r); if (!goal) return; if (r.carry ? nearestEnemy(g, r, 4) : man(goal, r) <= 9 && man(goal, r) >= 3) cmd(g, r, 'breach'); },
  overflow: (g, r) => { for (let c = 0; c < 5; c++) if (r.bank[c] >= g.cfg.capColor - 0.5) { if (!cmd(g, r, COL[c] === 'trap' ? (g.mode === 'turf4' ? 'paint' : 'trap') : COL[c], c === 2 ? { ...approach(g, homeCell(g, r)), vert: true } : c === 3 ? homeCell(g, r) : c === 4 ? enemies(g, r)[(g.tick / 30 | 0) % 2] : undefined)) cmd(g, r, 'convert', c); } },
};
const BOTS = {
  rush: { stance: () => 'attack', rules: ['sprintRun', 'breachGo', 'strikeOff', 'overflow'] },
  defend: { stance: () => 'defend', rules: ['strikeDef', 'wallHome', 'trapHome', 'sprintRun', 'overflow'] },
  balance: { stance: (g, r) => { if (!g.mode.startsWith('ctf')) return 'attack'; const cf = g.flags[0] && g.flags[0].team < 0 ? null : g.flags[r.team], h = g.homes[r.team]; const mate = g.runners.find(q => q.team === r.team && q !== r);
      const ne = nearestEnemy(g, r, 99); if (cf && (!cf.home || ne && man(ne, h) <= (g.teams2 ? 6 : 3))) { if (!mate || mate.stance !== 'defend' || !cf.home) return 'defend'; } return 'attack'; }, rules: ['strikeDef', 'strikeOff', 'sprintRun', 'breachGo', 'wallHome', 'overflow'] },
  harass: { stance: () => 'attack', rules: ['jamOpp', 'breachGo', 'strikeOff', 'sprintRun', 'overflow'] },
  allin: { stance: (g, r) => BOTS.balance.stance(g, r), rules: ['strikeDef', 'strikeOff', 'sprintRun', 'breachGo', 'wallHome', 'trapHome', 'jamOpp', 'overflow'] },
  hoard: { stance: () => 'attack', rules: [] },
};
function botTick(g, r) { const b = BOTS[r.strat]; if (r.stun > 0) return; r.stance = b.stance(g, r); for (const k of b.rules) RULES[k](g, r); }

// ---------- match ----------
export function playMatch(mode, seed, cfgOver, strats, levels) {
  const cfg = { ...CFG, ...(mode === 'ctf2' ? { capWin: 3 } : {}), ...cfgOver, cost: { ...CFG.cost, ...(cfgOver?.cost || {}) } };
  const g = makeGame(mode, seed, cfg, strats, levels || [cfg.aiLevel, cfg.aiLevel, cfg.aiLevel, cfg.aiLevel]);
  while (!g.over && g.tick < cfg.overtimeLimit + 10) {
    g.tick++;
    for (const r of g.runners) { const p = g.boards[r.id];
      const s0 = p.scroll; core.stepPlayer(p, []); if (p.level > cfg.levelCap) p.level = cfg.levelCap; if (p.scroll > s0) p.scroll = Math.max(s0, p.scroll - 0.004 * (1 - cfg.riseScale));
      gain(g, r, p);
      if (!p.alive) { g.log.deaths++; const nb = core.newPlayer(seedMix(seed, g.tick, r.id), r.id); nb.level = Math.max(1, p.level - 2); nb.tick = p.tick; g.boards[r.id] = nb; r.bank = r.bank.map(v => v * (1 - cfg.overloadLoss)); r.wild *= (1 - cfg.overloadLoss); r.stun = cfg.overloadStun; r.immune = cfg.overloadStun; drop(g, r); }
      else { const a = core.aiAct(p, r.level); if (a) core.input(p, a); } }
    if (g.tick % cfg.fieldEvery === 0) fieldStep(g, cfg.fieldEvery);
    if (g.tick % 30 === 0) for (const r of g.runners) botTick(g, r);
  }
  return g;
}
const seedMix = (s, t, i) => (s * 31 + t * 17 + i * 101) >>> 0 || 1;

// ---------- batch ----------
function summarize(res, mode, strats) {
  const teams = mode === 'ctf2' || mode === 'koth2', N = res.length, exp = teams ? 0.5 : 0.25;
  const wins = new Array(4).fill(0), sw = {}, sa = {}; let draws = 0, lens = [], comeb = 0, decided = 0, firstWin = 0, firstN = 0, lowScore = 0, timeouts = 0, cmds = 0, lost = 0, got = 0, deaths = 0;
  for (const x of res) { lens.push(x.len); cmds += x.cmds; lost += x.lost; got += x.got; deaths += x.deaths; if (x.timeout) timeouts++;
    for (let i = 0; i < 4; i++) { sa[x.strats[i]] = (sa[x.strats[i]] || 0) + 1; }
    if (x.winner < 0) { draws++; continue; } decided++;
    for (let i = 0; i < 4; i++) if (x.teamOf[i] === x.winner) { wins[i]++; sw[x.strats[i]] = (sw[x.strats[i]] || 0) + 1; }
    if (x.maxDef >= 1) comeb++; if (x.firstScorer >= 0) { firstN++; if (x.firstScorer === x.winner) firstWin++; }
    if (x.totalPts <= 1) lowScore++; }
  lens.sort((a, b) => a - b); const q = p => lens[Math.floor(p * (lens.length - 1))] / 60;
  const seat = wins.map(w => +(w / (decided || 1) / (teams ? 1 : 1) * (teams ? 1 : 1)).toFixed(3));
  const seatRate = wins.map(w => +(w / N).toFixed(3));
  const strat = {}; for (const s in sa) strat[s] = +((sw[s] || 0) / sa[s]).toFixed(3);
  return { mode, matches: N, expectedPerSeat: exp, seatWinRate: seatRate, stratWinRate: strat, stratAppear: sa, drawRate: +(draws / N).toFixed(3), timeoutRate: +(timeouts / N).toFixed(3),
    lenSec: { p10: Math.round(q(.1)), med: Math.round(q(.5)), p90: Math.round(q(.9)) }, comebackRate: +(comeb / (decided || 1)).toFixed(3), firstScorerWins: +(firstWin / (firstN || 1)).toFixed(3),
    lowScoreRate: +(lowScore / N).toFixed(3), cmdsPerPlayerPerMin: +(cmds / N / 4 / (lens.reduce((a, b) => a + b, 0) / N / 3600)).toFixed(1), powerWasted: +(lost / (got || 1)).toFixed(3), boardDeathsPerMatch: +(deaths / N).toFixed(2) };
}
function runBatch({ mode, n, off, cfgOver, stratList, fixed, levels }) {
  const out = [];
  for (let i = 0; i < n; i++) { const seed = off + i + 1, rr = core.rng(seed * 977 + 13); const s = fixed || [0, 1, 2, 3].map(() => stratList[Math.floor(rr() * stratList.length)]);
    const g = playMatch(mode, seed, cfgOver, s, levels);
    const teamOf = g.runners.map(r => r.team); const md = Math.max(...g.log.maxDef);
    out.push({ winner: g.winner, len: g.tick, teamOf, strats: s, timeout: !!g.timeout, cmds: g.log.cmds, lost: g.log.lostPower, got: g.log.gotPower, deaths: g.log.deaths, firstScorer: g.log.firstScorer, maxDef: g.winner >= 0 ? g.log.maxDef[g.winner] : 0, totalPts: g.score.reduce((a, b) => a + b, 0) }); }
  return out;
}
if (!isMainThread) { parentPort.postMessage(runBatch(workerData)); }
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), get = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
  const mode = get('mode', 'ctf2'), n = +get('n', 1000), cfgOver = { cost: {} };
  a.forEach((v, i) => { if (v === '--set') { const [k, val] = a[i + 1].split('='); if (k.startsWith('cost.')) cfgOver.cost[k.slice(5)] = +val; else if (k === 'chainMul') cfgOver.chainMul = val.split(',').map(Number); else cfgOver[k] = +val; } });
  const stratList = (get('strats', STRATS.filter(s => s !== 'hoard').join(','))).split(',');
  const skill = a.includes('--skill'), fixed = get('fixed', null)?.split(','), W = 24, per = Math.ceil(n / W);
  const levels = skill ? [4, 2, 2, 2] : null; const fx = skill ? ['balance', 'balance', 'balance', 'balance'] : fixed;
  const ps = []; for (let w = 0; w < W; w++) { const c = Math.min(per, n - w * per); if (c > 0) ps.push(new Promise(res => { const wk = new Worker(fileURLToPath(import.meta.url), { workerData: { mode, n: c, off: w * per, cfgOver, stratList, fixed: fx, levels } }); wk.on('message', res); })); }
  const all = (await Promise.all(ps)).flat(); const s = summarize(all, mode, stratList); s.config = { set: cfgOver, strats: fx || stratList, skill };
  console.log(JSON.stringify(s, null, a.includes('--json') ? 0 : 1));
}
