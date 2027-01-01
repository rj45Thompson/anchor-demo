// RJ 12-21: "attacks still go the wrong way". Table: every player blow x facing left/right x the stick before / with / after the button x standing / walking / blocking /
// in the air x 1P / 2P. The blow must land on the side the player pointed (or, with no stick, on the nearest enemy), and the facing is locked for the swing.
import * as C from '../core.js';
const DT = 1 / 60; let fails = 0, n = 0;
const bad = (m) => { fails++; if (fails < 25) console.log('FAIL ' + m); };
const BLOWS = [['jab', {punch: 1}], ['cross', {punch: 1, chain: 1}], ['hook', {move: 'hook'}], ['upper', {move: 'upper'}], ['body', {move: 'body'}], ['front', {move: 'front'}], ['kick', {kick: 1}], ['special', {special: 1}]];
function scene(two, dir) {
  const g = C.newGame({seed: 5}); C.enterArea(g, 'spin', 10); g.objects = []; g.spawnT = 1e9; g.fighters = g.fighters.filter((f) => f.player >= 0);
  const p = g.players[0]; Object.assign(p, {x: 10, z: 1.5, face: -dir, hp: 100, inv: 0, comboT: 0, combo: 0}); p.stats = p.stats || {strength: 10};
  if (two) { const q = g.players[1] || C.addPlayer?.(g, 'dez'); if (q) { q.x = 4; q.z = 1.5; } }
  return {g, p};
}
function foe(g, x, p) { const t = C.newGame({area: 'yards'}); t.spawnT = 0; t.players[0].x = 40; for (let i = 0; i < 600 && !t.fighters.some((f) => f.team === 1); i++) C.step(t, DT, [{}]);
  const f = t.fighters.find((f) => f.team === 1); Object.assign(f, {id: g.nextId++, kind: 'pigeon', hp: 9999, max: 9999, x, z: 1.5, y: 0, vx: 0, vz: 0, state: 'idle', frozen: true, face: -1, inv: 0, limbs: {armR: 999, armL: 999, legR: 999, legL: 999}}); g.fighters.push(f); return f; }
for (const two of [false, true]) for (const dir of [-1, 1]) for (const [name, key] of BLOWS) for (const when of ['with', 'before', 'after']) for (const stance of ['stand', 'walk', 'block']) {
  n++;
  const {g, p} = scene(two, dir), f = foe(g, p.x + dir * 0.9, p), other = foe(g, p.x - dir * 6, p);
  const sx = stance === 'walk' ? 0 : 0, tag = `${two ? '2P' : '1P'} ${name} dir ${dir} stick ${when} ${stance}`;
  const inp = (x, extra = {}) => [{x, z: stance === 'walk' ? 0.3 : 0, block: stance === 'block' && !extra.punch && !extra.kick && !extra.special && !extra.move, ...extra}, {}];
  const press = {punch: key.punch, kick: key.kick, special: key.special, move: key.move};
  let hp0 = f.hp; if (stance === 'block') for (let i = 0; i < 4; i++) C.step(g, DT, inp(0));   // he stands in his guard already; a guard that is raised only after the press takes the blow back (the sharp controls)
  if (when === 'with') C.step(g, DT, inp(dir, press));
  else if (when === 'before') { for (let i = 0; i < 6; i++) C.step(g, DT, inp(dir)); C.step(g, DT, inp(0, press)); }
  else { C.step(g, DT, inp(0, press)); for (let i = 0; i < 2; i++) C.step(g, DT, inp(dir)); }
  if (p.state !== 'attack') { for (let i = 0; i < 4 && p.state !== 'attack'; i++) C.step(g, DT, inp(when === 'after' ? dir : 0)); }
  if (p.state !== 'attack') { bad(tag + ': no attack started'); continue; }
  if (p.face !== dir) bad(tag + `: attack started facing ${p.face}`);
  const face0 = p.face;
  for (let i = 0; i < 60 && p.state === 'attack'; i++) { C.step(g, DT, inp(-dir)); if (p.state === 'attack' && p.face !== face0) { bad(tag + ': facing changed mid-swing'); break; } }   // the stick flips: the swing stays
  if (!(f.hp < hp0 || f.state === 'hurt' || f.state === 'down' || f.state === 'ko')) bad(tag + ': the blow did not land on the target in front');
  if (other.hp < 9999) bad(tag + ': the blow hurt the one behind');
}
// no stick at all: the nearest enemy on either side is turned to
for (const dir of [-1, 1]) for (const [name, key] of BLOWS.slice(0, 7)) { n++;
  const {g, p} = scene(false, dir), f = foe(g, p.x + dir * 0.9, p); const hp0 = f.hp;
  C.step(g, DT, [{punch: key.punch, kick: key.kick, move: key.move}, {}]); for (let i = 0; i < 40; i++) C.step(g, DT, [{}, {}]);
  if (!(f.hp < hp0 || f.state !== 'idle')) bad(`auto-face ${name} dir ${dir}: nobody was hit`);
}
// in the air: the kick goes where the stick points, with the stick pressed before, with or after the button
for (const dir of [-1, 1]) for (const when of ['with', 'before', 'after']) { n++;
  const {g, p} = scene(false, dir); C.step(g, DT, [{jump: 1}, {}]); for (let i = 0; i < 6; i++) C.step(g, DT, [{}, {}]);
  const press = {kick: 1};
  if (when === 'with') C.step(g, DT, [{x: dir, ...press}, {}]); else if (when === 'before') { C.step(g, DT, [{x: dir}, {}]); C.step(g, DT, [{x: 0, ...press}, {}]); } else { C.step(g, DT, [{...press}, {}]); C.step(g, DT, [{x: dir}, {}]); }
  for (let i = 0; i < 3 && p.state !== 'attack'; i++) C.step(g, DT, [{x: dir}, {}]);
  if (!(p.state === 'attack' && p.move === 'jumpkick' && p.face === dir && Math.sign(p.vx) === dir)) bad(`air kick dir ${dir} stick ${when}: state ${p.state} face ${p.face} vx ${p.vx}`);
}
console.log((fails ? 'FAIL ' : 'ok   ') + `${n} direction cases, ${fails} wrong`);
process.exit(fails ? 1 : 0);
