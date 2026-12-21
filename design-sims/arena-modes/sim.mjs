// Arena modes headless balance sim: Rocket-Duel (rounds, no pickups), Hook Duel (grapple), Jailbreak (2v2 jail+rescue).
// node sim.mjs --mode duel1|ffa4|team2|hook4|jail2 --n 1000 [--set k=v] [--fixed a,b,c,d] [--json]
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { fileURLToPath } from 'url';
const CFG = { R: 14, hz: 20, speed: 5.5, rocketSpeed: 11, rocketCd: 40, direct: 30, splash: 25, splashR: 3, kbk: 0.55, kbDecay: 0.88, hp: 100,
  roundWins: 3, roundMax: 90, aimSigma: 0.14, reactP: 0.12, dodgeT: 6, hookCd: 100, hookDash: 7, hookSave: 1, ringout: 1, shrinkStart: 6, shrinkLen: 20, Rmin: 7, jailPadT: 24, jailFreeAll: 1, respawnIn: 0 };
const STRATS = ['rusher', 'kiter', 'camper', 'hooker'];
const rng = s => { s = (s >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const gauss = r => { let a = 0; for (let i = 0; i < 4; i++) a += r(); return (a - 2) * 1.7; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function playRound(mode, cfg, strats, teamOf, r, hookOn) {
  const N = strats.length, P = [];
  for (let i = 0; i < N; i++) { const ang = (i / N) * Math.PI * 2 + (mode === 'jail2' ? 0 : r() * 0.2); const rad = cfg.R * 0.7;
    P.push({ i, team: teamOf[i], x: Math.cos(ang) * rad, y: Math.sin(ang) * rad, vx: 0, vy: 0, kx: 0, ky: 0, hp: cfg.hp, cd: 8 + (r() * 8 | 0), hook: 0, dodge: 0, dx: 0, dy: 0, alive: true, jailed: false, st: strats[i], pad: 0, fell: false });
  }
  const rockets = []; const jail = mode === 'jail2';
  const padOf = t => ({ x: t === 0 ? cfg.R - 1.5 : -(cfg.R - 1.5), y: 0 }); // pad that frees team t prisoners sits on the OTHER side (team 1-t's base)
  const stats = { shots: 0, hits: 0, ringouts: 0, rescues: 0 };
  for (let t = 0; t < cfg.roundMax * cfg.hz; t++) {
    const Rt = cfg.R - Math.max(0, Math.min(1, (t / cfg.hz - cfg.shrinkStart) / cfg.shrinkLen)) * (cfg.R - cfg.Rmin);
    for (const p of P) { if (!p.alive || p.jailed) continue;
      const foes = P.filter(q => q.team !== p.team && q.alive && !q.jailed); if (!foes.length) continue;
      let tg = foes[0], bd = 1e9; for (const q of foes) { const d = dist(p, q); if (d < bd) { bd = d; tg = q; } }
      let mx = 0, my = 0; const ux = (tg.x - p.x) / (bd || 1), uy = (tg.y - p.y) / (bd || 1), sp = cfg.speed / cfg.hz, strafe = ((p.i + (t / 60 | 0)) % 2 ? 1 : -1);
      const want = p.st === 'rusher' ? 4.5 : p.st === 'camper' ? 0 : 10.5;
      if (p.st === 'camper') { const dc = Math.hypot(p.x, p.y); if (dc > 5) { mx = -p.x / dc; my = -p.y / dc; } }
      else { const dd = bd - want; mx = ux * Math.sign(dd) * Math.min(1, Math.abs(dd) / 3) + -uy * strafe * 0.6; my = uy * Math.sign(dd) * Math.min(1, Math.abs(dd) / 3) + ux * strafe * 0.6; }
      // stay inside
      const dc = Math.hypot(p.x, p.y); if (dc > Rt - 2.5) { mx -= (p.x / dc) * 1.5; my -= (p.y / dc) * 1.5; }
      // jail rescue / guard behaviour
      if (jail) { const mate = P.find(q => q.team === p.team && q.jailed); const pad = padOf(p.team);
        if (mate && (p.st !== 'camper')) { const dp = dist(p, pad); if (dp > 1) { mx = (pad.x - p.x) / dp; my = (pad.y - p.y) / dp; } else { p.pad++; if (p.pad >= cfg.jailPadT) { for (const q of P) if (q.team === p.team && q.jailed) { q.jailed = false; q.hp = cfg.hp; const a = Math.atan2(padOf(1 - p.team).y, padOf(1 - p.team).x); q.x = Math.cos(a + Math.PI) * cfg.R * 0.6; q.y = Math.sin(a + Math.PI) * cfg.R * 0.6; stats.rescues++; if (!cfg.jailFreeAll) break; } p.pad = 0; } } } }
      // dodge incoming
      if (p.dodge > 0) { p.dodge--; mx = p.dx; my = p.dy; }
      else for (const rk of rockets) { if (rk.team === p.team) continue; const d = Math.hypot(rk.x - p.x, rk.y - p.y);
        if (d < 7 && (rk.vx * (p.x - rk.x) + rk.vy * (p.y - rk.y)) > 0 && r() < cfg.reactP) { p.dodge = cfg.dodgeT; const nx = -rk.vy, ny = rk.vx, nn = Math.hypot(nx, ny) || 1; const s = r() < 0.5 ? 1 : -1; p.dx = s * nx / nn; p.dy = s * ny / nn; break; } }
      // hook: dodge/escape/close
      if (hookOn && p.hook > 0) p.hook--;
      if (hookOn && p.st === 'hooker' && p.hook === 0 && (p.dodge > 0 || bd > 14)) { const hx = p.dodge > 0 ? p.dx : ux; const hy = p.dodge > 0 ? p.dy : uy; p.x += hx * cfg.hookDash; p.y += hy * cfg.hookDash; p.hook = cfg.hookCd; }
      p.vx = mx * sp; p.vy = my * sp; p.x += p.vx + p.kx; p.y += p.vy + p.ky; p.kx *= cfg.kbDecay; p.ky *= cfg.kbDecay;
      // ring-out
      if (Math.hypot(p.x, p.y) > Rt) { if (hookOn && cfg.hookSave && p.hook === 0 && (p.st === 'hooker' || r() < 0.35)) { const d = Math.hypot(p.x, p.y); p.x -= (p.x / d) * 6; p.y -= (p.y / d) * 6; p.kx = p.ky = 0; p.hook = cfg.hookCd; } else if (cfg.ringout) { p.fell = true; die(p, 'ring'); stats.ringouts++; } }
      // fire
      p.cd--; const tooClose = bd < 1.6; if (p.cd <= 0 && !tooClose && (p.st !== 'camper' || bd < 20)) { const lead = bd / cfg.rocketSpeed; const ax = tg.x + (tg.vx + tg.kx) * lead * cfg.hz * 0.7, ay = tg.y + (tg.vy + tg.ky) * lead * cfg.hz * 0.7;
        const sig = cfg.aimSigma * (p.st === 'camper' ? 0.6 : 1) * (0.5 + bd / 14), ang = Math.atan2(ay - p.y, ax - p.x) + gauss(r) * sig * 0.4;
        rockets.push({ x: p.x, y: p.y, vx: Math.cos(ang) * cfg.rocketSpeed / cfg.hz, vy: Math.sin(ang) * cfg.rocketSpeed / cfg.hz, team: p.team, owner: p.i, life: 40 }); p.cd = cfg.rocketCd; stats.shots++; }
    }
    function die(p, why) { p.hp = 0; if (jail && why !== 'ring') { p.jailed = true; const a = Math.atan2(padOf(1 - p.team).y, padOf(1 - p.team).x); p.x = Math.cos(a) * (cfg.R + 3); p.y = Math.sin(a) * 4; } else if (jail && why === 'ring') { p.jailed = true; } else p.alive = false; }
    for (let k = rockets.length - 1; k >= 0; k--) { const rk = rockets[k]; rk.x += rk.vx; rk.y += rk.vy; rk.life--; let boom = rk.life <= 0 || Math.hypot(rk.x, rk.y) > cfg.R + 4;
      let direct = null; for (const q of P) { if (!q.alive || q.jailed || q.team === rk.team) continue; if (Math.hypot(q.x - rk.x, q.y - rk.y) < 0.9) { direct = q; boom = true; break; } }
      if (boom) { for (const q of P) { if (!q.alive || q.jailed) continue; const d = Math.hypot(q.x - rk.x, q.y - rk.y); if (d > cfg.splashR && q !== direct) continue; const own = q.i === rk.owner || q.team === rk.team;
          const dm = q === direct ? cfg.direct + cfg.splash * 0.5 : cfg.splash * (1 - d / cfg.splashR); if (!own) { q.hp -= dm; stats.hits++; } const kb = cfg.kbk * (1 + (cfg.hp - Math.max(q.hp, 0)) / 60) * (q === direct ? 1 : (1 - d / cfg.splashR) + 0.3) * (own && q.team === rk.team && q.i !== rk.owner ? 0 : 1);
          const dd = d || 1; q.kx += (q.x - rk.x) / dd * kb * 0.5; q.ky += (q.y - rk.y) / dd * kb * 0.5; if (q.hp <= 0) die(q, 'hp'); }
        rockets.splice(k, 1); } }
    // end checks
    const alive = P.filter(p => p.alive && !p.jailed); const teams = new Set(alive.map(p => p.team));
    if (teams.size <= 1) return { winner: teams.size ? [...teams][0] : -1, ticks: t, stats };
  }
  return { winner: -1, ticks: cfg.roundMax * cfg.hz, stats, timeout: true };
}

export function playMatch(mode, seed, over, strats) {
  const cfg = { ...CFG, ...over }, r = rng(seed * 2654435761 >>> 0);
  const teamOf = mode === 'duel1' ? [0, 1] : mode === 'team2' || mode === 'jail2' ? [0, 0, 1, 1] : [0, 1, 2, 3];
  const S = strats.slice(0, teamOf.length), hookOn = mode === 'hook4' || over.hookOn === 1; const wins = {}; let rounds = 0, ticks = 0, lead = null, trailedWinner = false, timeouts = 0, first = -1, ringouts = 0, rescues = 0, shots = 0, hits = 0;
  const trail = {}; while (true) { const o = playRound(mode, cfg, S, teamOf, r, hookOn); rounds++; ticks += o.ticks; ringouts += o.stats.ringouts; rescues += o.stats.rescues; shots += o.stats.shots; hits += o.stats.hits; if (o.timeout) timeouts++;
    if (o.winner >= 0) { wins[o.winner] = (wins[o.winner] || 0) + 1; if (first < 0) first = o.winner; }
    const mx = Math.max(0, ...Object.values(wins)); for (const t of new Set(teamOf)) trail[t] = Math.max(trail[t] || 0, mx - (wins[t] || 0));
    if (mx >= cfg.roundWins || rounds >= 24) break; }
  const mx = Math.max(...Object.values(wins), 0), top = Object.keys(wins).filter(k => wins[k] === mx).map(Number); const winner = top.length === 1 && mx > 0 ? top[0] : -1;
  return { winner, teamOf, strats: S, rounds, ticks, comeback: winner >= 0 && trail[winner] >= 1, first, timeouts, ringouts, rescues, shots, hits };
}
function run({ mode, n, off, over, fixed }) { const out = []; for (let i = 0; i < n; i++) { const seed = off + i + 1, rr = rng(seed * 977 + 5); const s = fixed || [0, 1, 2, 3].map(() => STRATS[Math.floor(rr() * (over.noHook ? 3 : 4))]); out.push(playMatch(mode, seed, over, s)); } return out; }
if (!isMainThread) parentPort.postMessage(run(workerData));
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), get = (k, d) => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : d; };
  const mode = get('mode', 'ffa4'), n = +get('n', 1000), over = {}; a.forEach((v, i) => { if (v === '--set') { const [k, val] = a[i + 1].split('='); over[k] = +val; } });
  const fixed = get('fixed', null)?.split(','), W = 24, per = Math.ceil(n / W), ps = [];
  for (let w = 0; w < W; w++) { const c = Math.min(per, n - w * per); if (c > 0) ps.push(new Promise(res => new Worker(fileURLToPath(import.meta.url), { workerData: { mode, n: c, off: w * per, over, fixed } }).on('message', res))); }
  const all = (await Promise.all(ps)).flat(), N = all.length, teams2 = mode === 'team2' || mode === 'jail2', exp = mode === 'duel1' ? 0.5 : teams2 ? 0.5 : 0.25;
  const seatW = [0, 0, 0, 0], sw = {}, sa = {}; let draws = 0, comeb = 0, dec = 0, firstW = 0, ticks = 0, rounds = 0, to = 0, ro = 0, resc = 0, sh = 0, hi = 0; const lens = [];
  for (const x of all) { ticks += x.ticks; rounds += x.rounds; to += x.timeouts; ro += x.ringouts; resc += x.rescues; sh += x.shots; hi += x.hits; lens.push(x.ticks / 20); x.strats.forEach(s => sa[s] = (sa[s] || 0) + 1);
    if (x.winner < 0) { draws++; continue; } dec++; x.teamOf.forEach((t, i) => { if (t === x.winner) { seatW[i]++; sw[x.strats[i]] = (sw[x.strats[i]] || 0) + 1; } }); if (x.comeback) comeb++; if (x.first === x.winner) firstW++; }
  lens.sort((p, q) => p - q); const q = p => Math.round(lens[Math.floor(p * (lens.length - 1))]);
  const strat = {}; for (const s in sa) strat[s] = +((sw[s] || 0) / sa[s]).toFixed(3);
  console.log(JSON.stringify({ mode, matches: N, fairPerSeat: exp, seatWinRate: seatW.map(w => +(w / N).toFixed(3)), stratWinRate: strat, stratAppear: sa, drawRate: +(draws / N).toFixed(3), lenSec: { p10: q(.1), med: q(.5), p90: q(.9) }, roundsPerMatch: +(rounds / N).toFixed(2), comebackRate: +(comeb / (dec || 1)).toFixed(3), firstRoundWinnerWins: +(firstW / (dec || 1)).toFixed(3), roundTimeoutRate: +(to / rounds).toFixed(3), ringoutsPerRound: +(ro / rounds).toFixed(2), rescuesPerRound: +(resc / rounds).toFixed(2), accuracy: +(hi / (sh || 1)).toFixed(3), set: over, fixed: fixed || 'random' }, null, a.includes('--json') ? 0 : 1));
}
