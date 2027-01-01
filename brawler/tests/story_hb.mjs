// The human-speed autopilot yardstick (copy of for_web/story.mjs with a per-foe reaction of 0.30-0.45 s and a miss rate of 15/30/45% with 1/2/3 foes alive; story_r30.mjs = a flat 0.30 s). node story_hb.mjs <brawler dir> <out dir> <seed>; runhb.mjs <brawler dir> <seeds> prints first-try clears per street.
// The autopilot of SudsGame.cpp (Fly and Tour) on the web core, without Unreal: the story from Spin Street to the tower, one run per seed.
// Writes the log for port_full.py, which plays it on the C++ core, and prints the same lines as street_same.mjs. node story.mjs <brawler dir> <out dir> <seed> [recording of Unreal to compare the buttons with]
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import { join } from 'node:path'; import { tmpdir } from 'node:os';
const [, , dir = join(import.meta.dirname, '..'), out = join(tmpdir(), 'suds-story'), SEED = 1, rec] = process.argv, C = await import(pathToFileURL(dir + '/core.js').href); mkdirSync(out, { recursive: true }); C.setBelt(true); globalThis.__ZONE = true;
const DT = 1 / 60, KIND = Object.keys(C.KINDS), MV = Object.keys(C.MOVES), AREA = Object.keys(C.AREAS), OBJ = ['crate', 'barrel', 'planter', 'can', 'pipe', 'baguette'], ST = ['idle', 'walk', 'block', 'attack', 'hurt', 'down', 'getup', 'ko', 'jump', 'held'], SHOP = Object.keys(C.SHOPS), GEAR = ['knuckles', 'boots', 'jacket', 'chicken', 'foam'];
const EV = ['swing', 'hit', 'block', 'parry', 'burst', 'tired', 'grab', 'throw', 'jump', 'land', 'thud', 'ko', 'quip', 'over', 'area', 'door', 'doorEnd', 'behind', 'shutterUp', 'shutter', 'locked', 'rank', 'go', 'boss', 'boss-down', 'phase', 'won', 'pickup', 'break', 'thunk', 'slam', 'coin', 'eat', 'squeak', 'buy', 'rest', 'dash', 'combo', 'zone', 'round', 'match'], BIT = ['punch', 'kick', 'jump', 'grab', 'special', 'block', 'cancel'];
const N = (v) => (v == null ? 0 : +v), id = (v) => v ?? -1;
export function dump(g) {
  const o = [g.seed, g.t, g.hitstop, +g.over, +g.won, g.downs, g.nextId, AREA.indexOf(g.area), g.money, g.score, g.spawned, g.spawnT, +g.bossOut, g.rest, g.fighters.length, g.objects.length, g.coins.length, g.flying.length, g.beaten.length, g.players.length];
  for (const a of AREA) o.push(g.progress[a] || 0);
  const L = g.lock, D = g.door, z = g.zone, v = g.versus; o.push(+!!L, L ? L.lo : 0, L ? L.hi : 0, L ? L.to : 0, +!!D, D ? D.t : 0, D ? AREA.indexOf(D.to) : 0, D ? D.fromX : 0);
  o.push(+!!z, z ? z.left : 0, z ? id(z.held) : 0, z ? z.hits : 0, z ? z.combos : 0, z ? N(z.jolt) : 0, z ? Math.min(8, z.chain.length) : 0, v ? v.wins[0] : 0, v ? v.wins[1] : 0, v ? +v.over : 0, g.fight ? g.fight.hurt : 0, g.fight ? g.fight.parries : 0);
  for (const f of g.fighters) o.push(f.id, KIND.indexOf(f.kind), f.team, f.x, f.y, f.z, f.vx, f.vy, f.vz, f.face, ST.indexOf(f.state), f.t, f.move ? MV.indexOf(f.move) : -1, f.hp, f.inv, f.comboT, f.combo, N(f.stun), N(f.stagger), N(f.bstun), N(f.landT), f.struck, N(f.chainN), N(f.juggle), N(f.grey), f.think, id(f.held), id(f.by), f.kills, N(f.takeoff), N(f.retreatT),
    f.hold ? OBJ.indexOf(f.hold.kind) : -1, f.hold ? f.hold.hp : 0, +!!f.enraged, N(f.meter), +!!f.zh, +!!f.frozen, N(f.max), (f.gear || []).reduce((s, k) => s | 1 << GEAR.indexOf(k), 0), f.special ? MV.indexOf(f.special) : -1, f.stats ? f.stats.punch : 0, f.stats ? f.stats.stamina : 0, f.stats ? f.stats.defence : 0);
  for (const q of g.objects) o.push(q.id, OBJ.indexOf(q.kind), q.x, q.z, q.hp);
  for (const q of g.coins) o.push(q.id, q.x, q.y, q.z, q.vx, q.vy, q.vz, q.value, N(q.heal), q.t);
  for (const q of g.flying) o.push(q.id, OBJ.indexOf(q.kind), q.x, q.y, q.z, q.vx, q.vy, q.hp);
  const n = EV.map(() => 0); for (const e of g.events) { if (e.type === 'open' || e.type === 'big' || e.type === 'ringpress') continue; const i = EV.indexOf(e.type); if (i < 0) throw new Error('event ' + e.type); n[i]++; } o.push(...n); return o;
}
const fr = Math.fround, F60 = fr(1 / 60), seed = 7000 + +SEED, g = C.newGame({ seed, area: 'spin', x: 3, versus: false }), log = [], rows = [], P = () => g.players[0], lines = [];
const row = () => rows.push(Float64Array.from(dump(g))), op = (k, a = 0, b = 0, c = 0) => { let ret = 0; g.events = []; if (k === 0) ret = { ok: 2, poor: 0, known: 1 }[C.buy(g, P(), 'odd', C.SHOPS.odd.items[c].id)]; if (k === 1) C.rest(g); if (k === 2) C.revive(g); if (k === 3) C.enterArea(g, AREA[a], b); log.push(['op', k, a, b, c, ret]); row(); return ret; };
if (Object.keys(C.SHOPS)[0] !== 'odd') throw new Error('shop order');
let at = 0, tries = 0, guard = 0, guardMove = 0, guardN = 0, pilotT = 0, stuckT = 0, stuckX = 0, round = 0, slow = 0, acc = 0, n = 0, stop = false, from = 0, kos = 0, k0 = 0; const got = [], held = { move: undefined }, S = ['jab', 'hook', 'upper', 'kick', 'heavykick'];
function tour() {
  const lost = P().state === 'ko', boss = C.AREAS[AREA[at]].boss, leader = g.beaten.includes(boss);
  if (!lost && at && !leader && !g.won && g.area !== AREA[at]) { op(3, at, 3); lines.push(`area ${at}`); g.events = []; return true; }
  const done = !lost && (g.won || (at === 0 ? g.area !== 'spin' : leader && at < 4)); if (!lost && !done) return false;
  lines.push(`street ${at} ${lost ? 'lost' : 'cleared'}`); guard = 0;
  console.log('   ', AREA[at].padEnd(7), (lost ? 'lost' : 'cleared').padEnd(8), ((n - from) / 60).toFixed(0).padStart(4) + ' s, foes', kos - k0, 'health', P().hp.toFixed(0), 'money', g.money, 'bought so far', got.join(' ') || '-'); from = n; k0 = kos;
  if (lost) { if (++tries >= 4) { stop = true; return true; } op(2); lines.push('revive'); } else { tries = 0; if (++at > 4) { stop = true; return true; } }
  for (const i of [2, 0, 1]) { const r = op(0, 0, 0, i); if (r === 2) got.push(C.SHOPS.odd.items[i].id); lines.push(`buy 0 ${i} ${r === 2 ? 1 : 0}`); }
  op(1); lines.push('rest'); op(3, at, 3); lines.push(`area ${at}`); g.events = []; return true;
}
function fly(q) {
  const A = P(); let foe = null, best = 1e9; pilotT++;
  for (const f of g.fighters) { if (f.team !== 1 || f.state === 'ko') continue; const d = Math.abs(f.x - A.x) + Math.abs(f.z - A.z); if (d < best) { best = d; foe = f; } }
  if (tour()) return; if (A.state === 'ko') throw new Error('lost without the tour');
  if (foe) {
    if (guard > 0) { guard--; if (!guardMove) q.block = true; else { q.x = guardMove; q.z = A.z > 1.6 ? -1 : 1; } return; }
    for (const f of g.fighters.slice(1)) {
      if (f.team !== 1 || f.state !== 'attack' || !f.move || f.t < (.3 + .15 * ((f.id * .6180339) % 1)) || f.t > (.3 + .15 * ((f.id * .6180339) % 1)) + 1.01 / 60 || Math.abs(f.x - A.x) > (f.move === 'charge' ? 6 : 2.4) || Math.abs(f.z - A.z) > .9) continue;
      { guardN++; const alive = Math.min(3, g.fighters.filter((q) => q.team === 1 && q.state !== 'ko').length), pm = [0, .15, .30, .45][alive]; if (((f.id * 7919 + guardN * 104729) % 1000) / 1000 < pm) continue; } const hard = f.move === 'charge' || f.move === 'slam'; guard = hard ? 34 : 16; guardMove = hard ? (f.x > A.x ? -1 : 1) : 0; return;
    }
  }
  const L = g.lock; if (process.env.BACK && foe && L && (foe.x > L.hi || foe.x < L.lo)) {   // the foe stands outside the fence: draw it in, as a person does
    const away = foe.x > L.hi ? A.x - (L.hi - 2.4) : (L.lo + 2.4) - A.x, s = foe.x > L.hi ? -1 : 1; if (Math.abs(foe.x - A.x) > 1.3) { if (away > 0) q.x = s; else if ((foe.x > A.x) !== (A.face > 0)) q.x = foe.x > A.x ? .4 : -.4; return; }
  }
  stuckT = Math.abs(A.x - stuckX) < .004 && A.state === 'walk' ? stuckT + 1 : Math.max(0, stuckT - 1); stuckX = A.x; if (stuckT > 20) { stuckT = 0; round = 40; }
  if (round > 0) { round--; q.x = foe ? (foe.x > A.x ? 1 : -1) : 1; q.z = A.z > 2.4 ? -1 : 1; if (round === 20) q.jump = true; return; }
  if (!foe) { q.x = 1; q.z = A.z < 1.9 ? .5 : A.z > 2.5 ? -.5 : 0; return; }
  const dx = foe.x - A.x, dz = foe.z - A.z; if (Math.abs(dz) > .25) q.z = dz > 0 ? 1 : -1;
  if (Math.abs(dx) > 1.15) q.x = dx > 0 ? 1 : -1; else if ((dx > 0) !== (A.face > 0)) q.x = dx > 0 ? .4 : -.4;
  else if (Math.abs(dz) < .45) { if (foe.state === 'attack' && pilotT % 90 < 30) q.block = true; else if (pilotT % 14 === 0) q.move = S[Math.trunc(pilotT / 14) % 5]; }
}
for (let tick = 1; !stop && n < 60 * 60 * 40; tick++) {
  slow = Math.max(0, fr(slow - F60)); let dt = fr(F60 * (slow > .25 ? fr(.28) : slow > 0 ? fr(1 - fr(fr(2.88) * slow)) : 1));
  const q = { x: 0, z: 0, block: false, jump: false, move: undefined }; if (tick >= 20) fly(q); if (stop) break; if (!q.move) q.move = held.move;
  held.move = q.move; acc = Math.min(acc + dt, .1);
  while (acc >= DT) {
    acc -= DT; const i = { ...q, move: held.move }; C.step(g, DT, [i]); n++; log.push(['in', i.x, i.z, BIT.reduce((s, b, k) => s | (i[b] ? 1 << k : 0), 0), i.move ? MV.indexOf(i.move) : -1]); row();
    lines.push(`in ${i.x} ${i.z} ${+i.block} ${+i.jump} ${i.move ? MV.indexOf(i.move) : -1}`); held.move = undefined;
    for (const e of g.events) { if (e.type === 'boss-down') slow = 1.5; if (e.type === 'ko') { const f = g.fighters.find((o) => o.id === e.id); if (e.id !== P().id) kos++; if (f && f.team === 1 && !g.fighters.some((o) => o.team === 1 && o.state !== 'ko' && o.id !== e.id)) slow = Math.max(slow, fr(.7)); } }
  }
}
if (!stop) console.log('    TIME: 40 minutes');
if (rec) {
  const R = readFileSync(rec, 'utf8').trim().split('\n').map((l) => l.trim().split(' ').slice(1)).filter((t) => t[0] !== 'new' && t[0] !== 'stop').map((t) => t[0] === 'in' ? `in ${+t[1]} ${+t[2]} ${t[3]} ${t[4]} ${t[8]}` : t.join(' ')); let k = 0; while (k < Math.min(R.length, lines.length) && R[k] === lines[k]) k++;
  console.log(k >= lines.length ? `    BUTTONS as Unreal's own recording: all ${k}` : `    BUTTONS DIFFER from Unreal's recording at line ${k}: ${lines[k]} | ${R[k]}`);
}
mkdirSync(out + '/../stories', { recursive: true }); writeFileSync(out + `/../stories/s${SEED}.txt`, [`new ${seed}`, ...lines].map((l, i) => { const t = l.split(' '); return i + ' ' + (t[0] === 'in' ? `in ${t[1]} ${t[2]} ${t[3]} ${t[4]} 0 0 0 ${t[5]}` : l); }).join('\n') + '\n');   // for who_wins.mjs
const width = 1 + rows.reduce((m, r) => Math.max(m, r.length), 0), buf = new Float64Array(rows.length * width); rows.forEach((r, i) => { buf[i * width] = r.length; buf.set(r, i * width + 1); });
writeFileSync(out + '/story.ref.bin', Buffer.from(buf.buffer)); writeFileSync(out + '/story.in.json', JSON.stringify({ name: 'story ' + seed, seed, area: 0, x: 3, versus: 0, zone: 1, shop: 0, width, log })); console.log('steps', n);
