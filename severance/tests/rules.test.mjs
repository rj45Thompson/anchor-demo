// node severance/tests/rules.test.mjs
import { BodyTracker, Calibrator, view } from '../js/body.js';
import { Game, segInPoly, hitTest, clipPoly, polyArea, KINDS, QUARTERS, HIT, H, SPRITE_W, SPRITE_H, money, comboName, rng } from '../js/core.js';

let pass = 0; const bad = [];
const ok = (label, cond, detail = '') => { if (cond) pass++; else bad.push(label + (detail ? ': ' + detail : '')); };
const rect = [[0, 0], [SPRITE_W, 0], [SPRITE_W, SPRITE_H], [0, SPRITE_H]];
const ent = (over = {}) => Object.assign({ x: 500, y: 500, rot: 0, scale: 1 }, over);

// cutting a body in two
ok('a horizontal swipe through the middle hits', hitTest(ent(), 200, 500, 800, 500));
ok('a swipe far above misses', !hitTest(ent(), 200, 100, 800, 100));
ok('a short swipe that never reaches misses', !hitTest(ent(), 100, 500, 250, 500));
ok('a rotated body is hit where it now lies', hitTest(ent({ rot: Math.PI / 2 }), 660, 400, 660, 600) && !hitTest(ent(), 660, 400, 660, 600));
for (let a = 0; a < 6.28; a += 0.37) {
  const c = Math.cos(a), s = Math.sin(a);
  const h = hitTest(ent(), 500 - c * 600 + s * 80, 500 - s * 600 - c * 80, 500 + c * 600 + s * 80, 500 + s * 600 - c * 80);
  ok('off-centre swipe at ' + a.toFixed(2) + ' hits', h);
  if (!h) continue;
  const n = [-h.dy, h.dx], k = -(n[0] * h.x + n[1] * h.y);
  const p = clipPoly(rect, n[0], n[1], k), q = clipPoly(rect, -n[0], -n[1], -k);
  const A = polyArea(p), B = polyArea(q);
  ok('the two pieces add up to the whole at ' + a.toFixed(2), Math.abs(A + B - SPRITE_W * SPRITE_H) < 1);
  ok('neither piece is a sliver at ' + a.toFixed(2), Math.min(A, B) > SPRITE_W * SPRITE_H * 0.05, String(Math.min(A, B)));
}

// cutting a piece that is already in the air
let span = segInPoly([[0, 0], [100, 0], [100, 100], [0, 100]], -100, 50, 200, 50);
ok('a swipe through a piece finds where it enters and leaves', span && Math.abs(span[0] - 1 / 3) < 0.01 && Math.abs(span[1] - 2 / 3) < 0.01);
ok('the winding of the piece does not matter', segInPoly([[0, 0], [0, 100], [100, 100], [100, 0]], -100, 50, 200, 50));
ok('a swipe beside a piece misses it', !segInPoly([[0, 0], [100, 0], [100, 100], [0, 100]], -100, 150, 200, 150));

const fresh = (opt = {}) => { const g = new Game(Object.assign({ seed: 7 }, opt)); g.drain(); g.phase = 'waves'; g.spawned = 1; g.waveT = 1e9; g.stapleT = 1e9; return g; };
const still = (g, kind, x = 500, y = 500) => { const e = g.make(kind, { x, y, vx: 0, vy: 0 }); e.g = 0; e.vr = 0; e.rot = 0; e.age = 1; e.k = Object.assign({}, e.k, { zig: false }); return e; };

let g = fresh();
let e = still(g, 'steve');
ok('a swipe kills Steve', g.swipe('m', 100, 500, 900, 500) === 1 && !g.ents.includes(e));
ok('his salary is saved', g.saved === KINDS.steve.salary);

g = fresh(); e = still(g, 'karl');
g.swipe('m', 100, 500, 900, 500);
ok('Karl survives the first cut (clipboard)', g.ents.includes(e) && e.hp === 1);
e.cool = 0; e.x = 500; e.y = 500; e.vy = 0;
g.swipe('m', 900, 500, 100, 500);
ok('one pass of the blade is one cut, even back and forth inside', g.ents.includes(e));
g.swipe('m', 5000, 5000, 6000, 6000);
g.swipe('m', 100, 500, 900, 500);
ok('leaving and coming back cuts Karl again', !g.ents.includes(e));

g = fresh(); e = still(g, 'micro');
g.swipe('m', 100, 500, 900, 500);
ok('the Micromanager splits into three minis', g.ents.filter((x) => x.kind === 'mini').length === 3);

g = fresh(); still(g, 'intern');
g.swipe('m', 100, 500, 900, 500);
ok('slicing the intern is a strike', g.strikes === 1 && g.saved === 0);
still(g, 'dog'); g.swipe('b', 100, 500, 900, 500);
ok('slicing the office dog is a strike', g.strikes === 2);
still(g, 'intern'); g.swipe('c', 100, 500, 900, 500);
ok('three strikes end the game', g.over && g.drain().some((x) => x.type === 'gameover'));

g = fresh(); e = still(g, 'steve', 500, H + 400); e.vy = 10;
g.step(0.016);
ok('a boss who gets away is a strike', g.strikes === 1);
g = fresh(); e = still(g, 'intern', 500, H + 400); e.vy = 10;
g.step(0.016);
ok('an intern who falls away is not a strike', g.strikes === 0);

g = fresh();
still(g, 'steve', 300); still(g, 'pam', 550); still(g, 'brad', 800);
g.swipe('m', 0, 500, 1100, 500);
g.drain(); g.step(0.5);
let ev = g.drain().find((x) => x.type === 'combo');
ok('three in one swing is a MASS LAYOFF', ev && ev.n === 3 && ev.name === 'MASS LAYOFF');
ok('a combo pays a bonus', g.saved > KINDS.steve.salary + KINDS.pam.salary + KINDS.brad.salary);

g = fresh();
g.head = { x: 500, y: 700, ok: true };
g.throwStapler(0, 0);
for (let i = 0; i < 200; i++) g.step(0.02);
ok('a stapler hits a head that did not move', g.strikes === 1);
g = fresh();
g.head = { x: 500, y: 700, ok: true };
g.throwStapler(0, 0);
g.head.x = 850;
for (let i = 0; i < 200; i++) g.step(0.02);
ok('a stapler misses a head that moved', g.strikes === 0 && g.dodges === 1);

// a whole fiscal year, played by a bot that cuts everything except the innocent
g = new Game({ seed: 3 });
const bosses = []; let sawYearend = false, yearWaited = true, years = 0, ticks = 0, spawnedInnocent = 0, quarters = [];
while ((!years || g.year < 2) && !g.over && ticks < 400000) {
  g.step(1 / 60); ticks++;
  if (ticks % 6 === 0) for (const x of [...g.ents]) {
    if (x.k.innocent || x.age < 0.2 || x.y > H - 100 || x.cool > 0) continue;
    const before = g.ents.length;
    const blockers = g.ents.filter((o) => o.k.innocent && hitTest(o, x.x - 1, x.y, x.x + 1, x.y));
    if (blockers.length) continue;
    g.swipe('bot' + ticks + '-' + x.id, x.x - 1, x.y, x.x + 1, x.y);
    g.rest('bot' + ticks + '-' + x.id);
  }
  g.staplers.length = 0;
  if (g.phase === 'yearend') { sawYearend = true; const y = g.year; g.step(5); if (g.phase !== 'yearend' || g.year !== y) yearWaited = false; g.nextYear(); }
  for (const v of g.drain()) {
    if (v.type === 'bossdown') bosses.push(v.kind);
    if (v.type === 'year') years++;
    if (v.type === 'quarter') quarters.push(v.q);
    if (v.type === 'spawn' && v.e.k.innocent) spawnedInnocent++;
  }
  if (g.strikes) g.strikes = 0;
}
ok('the year has four boss fights in order', bosses.join() === 'vibes,consult,cfo,ceo', bosses.join());
ok('finishing Q4 ends the year and starts year 2', years === 1 && g.year === 2);
ok('the year end waits for the player to choose another year', sawYearend && yearWaited);
ok('innocents do turn up', spawnedInnocent > 0);
ok('the CEO takes many cuts', KINDS.ceo.hp >= 20);

g = fresh(); e = g.make('vibes'); e.age = 2; e.x = 500; e.y = 500; g.phase = 'boss'; g.strikes = 2;
for (let i = 0; i < KINDS.vibes.hp; i++) {
  e.cool = 0; e.x = 500; e.y = 500; e.rot = 0;
  g.swipe('z', 0, 500, 1000, 500); g.rest('z');
}
ok('a quarter boss dies after its hp in cuts', !g.ents.includes(e));
ok('beating a quarter boss forgives one strike', g.strikes === 1);

g = fresh(); g.phase = 'boss'; e = g.make('consult'); e.minionT = 1e9; e.throwT = 1e9; g.bossEnt = e; g.drain();
for (let i = 0; i < 300; i++) g.step(1 / 60);
let shield = g.ents.find((x) => x.orbit === e);
ok('the Consultant hides behind the intern', shield && shield.kind === 'intern' && g.drain().some((x) => x.type === 'shield'));
e.hp = 1; e.cool = 0; g.cut(e, {});
ok('the human shield is let go when the Consultant goes down', g.ents.includes(shield) && !shield.orbit);
g = fresh(); g.head = { x: 800, y: 800, ok: true }; g.phase = 'boss'; e = g.make('cfo'); e.minionT = 1e9; e.throwT = 0.01; e.age = 2; e.x = 300; g.bossEnt = e;
g.step(1 / 60);
ok('the CFO throws three in a row', g.staplers.length === 3 && new Set(g.staplers.map((s) => Math.round(s.tx))).size === 3);
ok('they land one after another', g.staplers[0].t > g.staplers[1].t && g.staplers[1].t > g.staplers[2].t);
e.hp = 2; e.throwT = 1e9; g.drain(); g.step(1 / 60);
ok('a boss at half health gets angrier, once', g.drain().filter((x) => x.type === 'enrage').length === 1);
g.step(1 / 60);
ok('and does not announce it again', !g.drain().some((x) => x.type === 'enrage'));

ok('money reads well', money(4.2e6) === '$4.2M' && money(185e3) === '$185K');
ok('one kill is no combo', comboName(1) === null);
ok('quarters get harder', QUARTERS.every((q, i) => !i || (q.n > QUARTERS[i - 1].n && q.staplers < QUARTERS[i - 1].staplers)));
const a1 = rng(5), a2 = rng(5);
ok('the same seed deals the same game', a1() === a2() && a1() === a2());

// ---- body control ----
const lm = (over = {}) => {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
  const base = { 0: [0.5, 0.25], 11: [0.6, 0.4], 12: [0.4, 0.4], 13: [0.66, 0.52], 14: [0.34, 0.52], 15: [0.68, 0.64], 16: [0.32, 0.64] };
  for (const [i, [x, y]] of Object.entries(Object.assign(base, over))) p[i] = { x, y, visibility: 0.99 };
  return p;
};
let cal = new Calibrator(1);
let res = cal.update(lm(), 4 / 3, 0.5);
ok('arms down does not calibrate', res.body && !res.up && res.progress === 0);
const up = { 13: [0.66, 0.26], 14: [0.34, 0.26], 15: [0.66, 0.10], 16: [0.34, 0.10] };
for (let i = 0; i < 12; i++) res = cal.update(lm(up), 4 / 3, 0.1);
ok('both arms up for a second calibrates', res.ref && Math.abs(res.ref.cx - 0.5 * 4 / 3) < 0.02 && Math.abs(res.ref.cy - 0.4) < 0.02);
ok('nobody in frame does not calibrate', !new Calibrator(1).update(null, 1, 2).ref);
const vw = view(res.ref, 1778);
ok('shoulders land a bit below the middle of the screen', Math.abs(res.ref.cy * vw.k + vw.oy - 570) < 1 && Math.abs(res.ref.cx * vw.k + vw.ox - 889) < 1);
let tr = new BodyTracker();
tr.update(lm(), 4 / 3, vw, 0.033);
ok('a body gives two hands and a head', tr.hands[0] && tr.hands[1] && tr.head.ok);
ok('mirrored: the left wrist of the picture is on the right of the screen', tr.hands[1].wx > tr.hands[0].wx);
let st = tr.update(lm(), 4 / 3, vw, 0.033);
ok('hands held still make slow strokes', st.length === 2 && st.every((s) => s.speed < 100));
st = tr.update(lm({ 15: [0.78, 0.30], 13: [0.72, 0.42] }), 4 / 3, vw, 0.05);
const fast = st.find((s) => s.id === 'hand0');
ok('a swung arm makes a fast stroke', fast && fast.speed > 900, fast && String(fast.speed));
ok('the other hand stays slow', st.find((s) => s.id === 'hand1').speed < 300);
st = tr.update(null, 4 / 3, vw, 0.5);
ok('losing the body drops the hands and counts time lost', !st.length && !tr.hands[0] && tr.lost === 0.5 && !tr.head.ok);
g = fresh(); e = still(g, 'ceo'); e.k = Object.assign({}, KINDS.ceo); e.age = 2; e.x = 500; e.y = 500;
g.swipeSegs('hand0', [[0, 450, 1000, 450], [0, 500, 1000, 500], [0, 550, 1000, 550]]);
ok('one swing of a long blade is one cut on a boss', e.hp === e.maxHp - 1);

console.log(`rules: ${pass + bad.length} checks, ${bad.length} failed.`);
for (const b of bad) console.log('FAIL ' + b);
process.exit(bad.length ? 1 : 0);
