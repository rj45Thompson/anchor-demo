// Robot players for one to four on one street: each picks the man who is nearest to him and not to a friend, answers what he sees coming, and helps a friend who was knocked out. Used by four.mjs; nothing of the game itself.
import * as C from '../core.js';
export const DT = 1 / 60, LEAD = {yards: 'bigcoo', market: 'crumb', ledger: 'auditor', tower: 'starch'}, STREETS = Object.keys(LEAD), KINDS = ['mags', 'dez', 'mags', 'dez'];
const AWAY = ['breaker', 'charge', 'slam', 'cling', 'spin'], MOVES = ['jab', 'cross', 'hook', 'kick'];
export const KNOW = {idle: null, hits: {react: 9, sees: 0, gap: 0.3, wrong: 0}, clumsy: {react: 0.42, sees: 0.3, gap: 0.6, wrong: 0.35}, normal: {react: 0.36, sees: 0.45, gap: 0.5, wrong: 0.2}, right: {react: 0.2, sees: 0.9, gap: 0.34, wrong: 0}};
export const live = (g) => g.fighters.filter((f) => f.team === 1 && f.state !== 'ko'), up = (g) => g.players.filter((p) => p.state !== 'ko' && !p.away);
function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function bot(how, seed, helps = true) {
  const k = KNOW[how], R = rng(seed), plan = new Map(); let last = -9, n = 0, grabAt = -9, side = 0;
  return (g, p, i) => {
    const T = i / 60, q = {x: 0, z: 0}, L = live(g); if (!k || p.state === 'ko') return q;
    if (['down', 'getup'].includes(p.state)) { q.punch = i % 12 < 3; return q; }
    const mates = up(g).filter((o) => o !== p), down = helps && g.four ? g.players.find((o) => o.state === 'ko' && !o.away && o.t > 1 && (o.helped || 0) < (C.HELPS ?? 0) && Math.abs(o.x - p.x) < 9 && !mates.some((m) => m.state === 'help' || Math.abs(m.x - o.x) < Math.abs(p.x - o.x))) : null;
    const danger = L.some((f) => !['down', 'getup'].includes(f.state) && Math.abs(f.x - p.x) < 2 && Math.abs(f.z - p.z) < 1.2);
    if (p.state === 'help') { q.grab = !L.some((f) => f.state === 'attack' && Math.abs(f.x - p.x) < 1.8 && Math.abs(f.z - p.z) < 0.5 && f.t > k.react && R() < k.sees); return q; }
    if (down && !danger) { const dx = down.x - p.x, dz = down.z - p.z; if (Math.abs(dx) < 0.9 && Math.abs(dz) < 0.6) q.grab = true; else { q.x = Math.abs(dx) > 0.5 ? Math.sign(dx) : 0; q.z = Math.max(-1, Math.min(1, dz * 3)); } return q; }
    if (!L.length) { const at = g.area === 'spin' ? 23 : C.AREAS[g.area].length - 14, mid = at + (p.player - 1.5) * 0.9; if (Math.abs(p.x - mid) > 0.6) q.x = p.x < mid ? 1 : -1; return q; }
    if (p.held != null) { const o = L.filter((f) => f.id !== p.held && Math.abs(f.x - p.x) < 6), s = o.reduce((a, f) => a + Math.sign(f.x - p.x), 0) || p.face; q.x = Math.sign(s); if (i % 6 < 3) q.punch = true; return q; }
    let blow = null, wrong = false;
    for (const f of L) {
      if (f.state !== 'attack' || Math.abs(f.x - p.x) > (['slam', 'charge'].includes(f.move) ? 4 : 2.4) || Math.abs(f.z - p.z) > 1) continue;
      const key = f.id + ':' + Math.round((g.t - f.t) * 4); if (!plan.has(key)) plan.set(key, [R() < k.sees, R() < k.wrong]);
      const m = C.moveFor(f), [sees, bad] = plan.get(key); if (sees && f.t > k.react && f.t < m.b && (!blow || AWAY.includes(f.move))) { blow = f; wrong = bad; }
    }
    const d = (o) => Math.abs(o.x - p.x) + Math.abs(o.z - p.z) + (['down', 'getup'].includes(o.state) ? 4 : 0) - (how !== 'hits' && o.stagger > 0 ? 2.5 : 0) + (mates.some((m) => Math.abs(m.x - o.x) + Math.abs(m.z - o.z) < 1.3) ? 1.5 : 0);
    const f = L.reduce((a, b) => d(b) < d(a) ? b : a), dx = f.x - p.x, dz = f.z - p.z, sx = Math.sign(dx) || 1, near = Math.abs(dx) < 1.15 && Math.abs(dz) < 0.5;
    if (!blow) side = 0;
    if (blow && AWAY.includes(blow.move) !== wrong) { q.z = side ||= p.z > 2.1 ? -1 : 1; if (blow.move === 'slam') q.x = -Math.sign(blow.x - p.x); }
    else if (blow) q.block = true;
    else if (how !== 'hits' && f.way === 'grab' && near && !(f.stagger > 0) && T - grabAt > 0.5 && (how === 'right' || R() < 0.02)) { q.grab = true; q.x = sx * 0.1; grabAt = T; }
    else if (near) { if (T - last > k.gap * (how === 'right' && f.open > 0 ? 0.75 : 1)) { q.move = MOVES[n++ % 4]; q.x = sx * 0.2; last = T; } }
    else { q.x = Math.abs(dx) > 1 ? sx : 0; q.z = Math.max(-1, Math.min(1, dz * 3)); }
    return q;
  };
}
export function game(n, seed, area = 'spin', easy = false) {   // n heroes at the beginning of a street, as strong as the story makes them there
  const g = Object.assign(C.newGame({seed, four: true}), {easy}); while (g.players.length < n) C.addPlayer(g, KINDS[g.players.length]);
  const a = STREETS.indexOf(area); g.beaten = STREETS.slice(0, Math.max(0, a)).map((s) => LEAD[s]); for (const p of g.players) for (const s in p.stats) p.stats[s] = a < 0 ? 10 : 12 + 3.2 * a; C.enterArea(g, area, area === 'spin' ? undefined : 6); for (const p of g.players) p.hp = C.maxHp(p); return g;
}
export function play(n, how, seed, {area = 'spin', easy = false, secs = 300, look, helps = true} = {}) {   // the whole street, the leader included
  const g = game(n, seed, area, easy), B = g.players.map((_, i) => bot(Array.isArray(how) ? how[i] : how, seed * 7919 + i * 131, helps)); let most = 0, kos = 0, was = g.players.map(() => false), help = 0;
  const end = (won, T) => ({won, T, g, most, kos, help, up: up(g).length, hp: up(g).reduce((a, p) => a + p.hp / C.maxHp(p), 0) / n, money: g.money + g.coins.reduce((a, c) => a + (c.value || 0), 0), spawned: g.spawned});
  for (let i = 0; i < secs * 60; i++) {
    if (g.over || !up(g).length) return end(0, i / 60); if (C.streetCleared(g) && g.spawned >= C.tot(g) && (area === 'spin' || g.beaten.includes(LEAD[area])) && !live(g).length) return end(1, i / 60);
    const q = g.players.map((p, k) => B[k] ? B[k](g, p, i) : {}); C.step(g, DT, q); look?.(g, i, q); most = Math.max(most, live(g).length);
    g.players.forEach((p, k) => { const ko = p.state === 'ko'; if (ko && !was[k]) kos++; if (!ko && was[k]) help++; was[k] = ko; });
  }
  return end(0, secs);
}
