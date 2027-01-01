// ONE AND TWO PLAYERS STAY AS THEY ARE: 36 fights (three each on every street for one and for two players, and six right through a door and a knock-out), every number of the game hashed ten times a second.
//   node brawler/tests/same12.mjs            compares with same12.json          node brawler/tests/same12.mjs --write     makes it again (only after a change that was MEANT for one and two players)
//   Played without the get-up ring (newGame({ring: false})), which came later and is meant for everybody.
//   FOUR=1 plays the same fights with the switch for four players on: with two on the street it must change nothing either
import {readFileSync, writeFileSync} from 'fs'; import * as C from '../core.js';
const at = new URL('./same12.json', import.meta.url), DT = 1 / 60, four = process.env.FOUR === '1', OFF = JSON.parse(process.env.OFF || '{"ring":false}'), S = ['spin', 'yards', 'market', 'ledger', 'tower'], LEAD = ['bigcoo', 'crumb', 'auditor', 'starch'];
const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mix = (h, s) => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const skip = new Set(['four', 'helped', 'walkIn', 'tow', 'idleFor', 'owed', 'change', 'moreT', 'moreN']),   // the switch's own counters
   plain = (k, v) => skip.has(k) ? undefined : v;
export function fight(n, area, seed, secs, lead) {
  const g = C.newGame({seed, ...(four && {four: true}), ...OFF}), R = rng(seed * 31 + n); if (n > 1) C.addPlayer(g, 'dez'); const a = S.indexOf(area);
  g.beaten = LEAD.slice(0, Math.max(0, a - 1)); for (const p of g.players) for (const s in p.stats) p.stats[s] += 3 * a; if (a) C.enterArea(g, area, 6); if (lead) { g.progress[area] = C.AREAS[area].total; C.enterArea(g, area, 8); } for (const p of g.players) p.hp = C.maxHp(p);
  let h = 2166136261, rounds = 0; const M = ['jab', 'cross', 'hook', 'kick', 'upper'];
  for (let i = 0; i < secs * 60; i++) {
    const q = g.players.map((p, k) => { const L = g.fighters.filter((f) => f.team === 1 && f.state !== 'ko'), f = L.sort((u, v) => Math.abs(u.x - p.x) - Math.abs(v.x - p.x))[0], o = {x: 0, z: 0};
      if (!f) { o.x = 1; return o; } const dx = f.x - p.x, dz = f.z - p.z, c = R(); if (['down', 'getup'].includes(p.state)) { o.punch = i % 14 < 3; o.x = c < 0.3 ? 1 : 0; return o; }
      if (Math.abs(dx) > 1) o.x = Math.sign(dx); o.z = Math.max(-1, Math.min(1, dz * 2)); if (f.state === 'attack' && (seed + k) % 3 && c < 0.8) o.block = true; else if (i % 17 === k) { if (c < 0.8) o.move = M[(i / 17 | 0) % 5]; else if (c < 0.9) o.grab = true; else if (c < 0.95) o.jump = true; else o.special = true; } return o; });
    C.step(g, DT, q); if (g.over && rounds++ < 2) { g.events = []; C.revive(g); } if (i % 6 === 0) h = mix(h, JSON.stringify(g, plain));
  }
  return h.toString(16);
}
if (process.argv[1]?.endsWith('same12.mjs')) {
  const out = {}; for (const n of [1, 2]) { for (const area of S) for (const s of [1, 2, 3]) out[`${n} ${area} ${s}`] = fight(n, area, 400 + s * 17, 50, s === 3 && area !== 'spin'); for (const s of [7, 8, 9]) out[`${n} long ${s}`] = fight(n, 'spin', s * 101, 150); }
  if (process.argv[2] === '--write') { writeFileSync(at, JSON.stringify(out, null, 1) + '\n'); console.log('written: ' + Object.keys(out).length + ' fights'); process.exit(0); }
  const old = JSON.parse(readFileSync(at)), diff = Object.keys(old).filter((k) => old[k] !== out[k]); console.log(`${diff.length ? 'FAIL' : 'ok  '} one and two players${four ? ' with the switch on' : ''}: ${Object.keys(old).length} fights, different ${diff.length}${diff.length ? ': ' + diff.join(', ') : ''}`); process.exit(diff.length ? 1 : 0);
}
