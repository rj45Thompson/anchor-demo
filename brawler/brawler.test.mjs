// Suds & Thunder: the rules without a browser. node brawler/brawler.test.mjs
import * as C from './core.js';
import {BARKS} from './barks.js';

let bad = 0, n = 0;
const check = (c, what) => { n++; if (!c) { bad++; console.log('FAIL ' + what); } else console.log('ok   ' + what); };
const DT = 1 / 60;
const run = (g, secs, inp = {}) => { const ev = []; for (let t = 0; t < secs; t += DT) { C.step(g, DT, [inp]); ev.push(...g.events); } return ev; };
const press = (g, k, secs = 0.8) => [...run(g, 0.05, {[k]: true}), ...run(g, secs)];
function setup(kind = 'pigeon', gap = 1.0) {
  const g = C.newGame();
  g.objects = []; g.spawnT = 1e9;
  const p = g.players[0];
  p.inv = 0; p.x = 20; p.z = 2;
  g.spawned = 1; const e = addEnemy(g, kind, 20 + gap);
  return {g, p, e};
}
function addEnemy(g, kind, x, z = 2) {
  const tmp = C.newGame(); const f = C.addPlayer(tmp, 'mags');
  Object.assign(f, {id: g.nextId++, kind, team: 1, x, z, stats: null, player: -1, hp: C.KINDS[kind].hp, inv: 0, think: 1e9, goal: null, face: -1, state: 'idle'});
  f.limbs = C.freshLimbs(f); f.wear = 0; f.struck = 0;
  g.fighters.push(f); return f;
}
const hold = (f) => { f.frozen = true; };

// a kick into a crowd clears it (the third man)
{ const {g, p, e} = setup('pigeon', 1.0); hold(e);
  const b = addEnemy(g, 'pigeon', 21.3, 2.9), c = addEnemy(g, 'pigeon', 21.6, 1.2); hold(b); hold(c);
  p.face = 1;
  const heavy = new Set(press(g, 'kick', 0.7).filter((v) => v.type === 'hit' && v.heavy).map((v) => v.id));
  check(heavy.size === 3, 'one kick with three in front of you puts all three on the ground'); }
{ const {g, p, e} = setup('pigeon', 1.0); hold(e); p.face = 1;
  const ev = press(g, 'kick', 0.7).filter((v) => v.type === 'hit');
  check(ev.length === 1 && !ev[0].heavy, 'the same kick at one man alone is an ordinary kick'); }
{ const {g, p, e} = setup('bigcoo', 1.2); hold(e); const b = addEnemy(g, 'pigeon', 21.3, 2.6); hold(b); p.face = 1;
  press(g, 'kick', 0.7);
  check(e.state !== 'down', 'a sweep does not put a leader on the ground'); }
// walking
{ const g = C.newGame(); g.spawnT = 1e9; const p = g.players[0], x = p.x;
  run(g, 1, {x: 1}); check(p.x > x + 3 && p.state === 'walk', 'holding right walks right');
  const z = p.z; run(g, 0.5, {z: -1}); check(p.z < z - 0.8, 'holding up walks into the street');
  run(g, 10, {z: -1}); check(p.z >= 0.15, 'the back wall stops the player'); }

// punch combo
{ const {g, p, e} = setup('baker'); hold(e);
  let ev = press(g, 'punch', 0.45);
  check(ev.some((v) => v.type === 'hit') && e.hp < C.KINDS.baker.hp, 'a punch in reach hurts');
  const moves = [];
  p.combo = 0; p.comboT = 0; e.hp = 999;
  for (let i = 0; i < 3; i++) { e.x = p.x + 1; e.state = 'idle'; e.y = 0; e.vx = 0; moves.push(...press(g, 'punch', 0.55).filter((v) => v.type === 'swing').map((v) => v.move)); }
  check(moves.join() === 'jab,cross,upper', 'three punches are jab, cross, uppercut: ' + moves); }

// kick, reach
{ const {g, e} = setup('baker', 4); hold(e);
  press(g, 'kick'); check(e.hp === C.KINDS.baker.hp, 'a kick out of reach misses'); }
{ const {g, e} = setup('baker', 1.4); hold(e);
  press(g, 'kick'); check(e.hp < C.KINDS.baker.hp, 'a kick in reach hurts'); }

// jump kick
{ const {g, p, e} = setup('baker', 1.6); hold(e);
  run(g, 0.05, {jump: true}); run(g, 0.15);
  check(p.y > 0.5, 'jump leaves the ground');
  const ev = [...run(g, 0.05, {kick: true}), ...run(g, 1)];
  check(ev.some((v) => v.type === 'swing' && v.move === 'jumpkick') && e.hp < C.KINDS.baker.hp, 'kick in the air is a jump kick and hits');
  check(p.y === 0, 'the player lands'); }

// block
{ const {g, p, e} = setup('baker');
  run(g, 0.1, {block: true});
  C.damage(g, p, 20, -1, 2, false, e);
  check(p.hp > 115 && p.state === 'block', 'a blocked hit barely hurts'); }

// knockdown and get up
{ const {g, e} = setup('baker'); hold(e);
  C.damage(g, e, 10, 1, 5, true, g.players[0]);
  check(e.state === 'down', 'a heavy hit knocks down');
  check(!C.damage(g, e, 10, 1, 5, false, g.players[0]), 'someone on the ground cannot be hit');
  run(g, 3); check(['idle', 'walk'].includes(e.state), 'they get up again'); }

// coins and quip
{ const {g, p, e} = setup(); hold(e); e.hp = 1;
  const ev = press(g, 'punch', 0.5);
  check(e.state === 'ko', 'zero health is a knockout');
  check(ev.some((v) => v.type === 'quip' && BARKS.pigeon.ko.includes(v.text)), 'a beaten pigeon says a line');
  check(g.coins.length > 0, 'a beaten pigeon drops quarters');
  p.x = e.x; run(g, 3, {}); p.x = g.coins[0]?.x ?? p.x;
  for (let i = 0; i < 40 && g.coins.length; i++) { p.x = g.coins[0].x; p.z = g.coins[0].z; run(g, 0.2); }
  check(g.money >= 8 && g.money <= 16, 'walking over them collects 8 to 16 quarters (a rat pays 2 to 4, Spin Street pays 4x): ' + g.money); }

// grab and throw a person
{ const {g, p, e} = setup('baker', 0.8); hold(e);
  run(g, 0.05, {grab: true}); run(g, 0.1);
  check(p.held === e.id && e.state === 'held', 'grab holds the fighter in front');
  press(g, 'punch', 0.5);
  check(p.held === null && e.hp < C.KINDS.baker.hp && ['down', 'getup'].includes(e.state), 'punch while holding throws them down'); }

// objects
{ const {g, p, e} = setup('baker', 5); hold(e);
  g.objects.push({id: 999, kind: 'can', x: p.x + 0.3, z: p.z, hp: 6});
  run(g, 0.05, {grab: true}); run(g, 0.1);
  check(p.hold?.kind === 'can' && !g.objects.length, 'grab picks up a trash can');
  press(g, 'punch', 1.2);
  check(!p.hold && e.hp < C.KINDS.baker.hp, 'the thrown can hits someone 5 m away'); }
{ const {g, p, e} = setup('baker', 1.7); hold(e);
  p.hold = {kind: 'pipe', hp: 8};
  const ev = press(g, 'punch', 0.7);
  check(ev.some((v) => v.type === 'swing' && v.move === 'swing') && e.hp < C.KINDS.baker.hp && p.hold.hp === 7, 'a pipe is swung and wears'); }
// rewards: the coins of a KO start low and go out to the side away from the hero, never up into the camera
{ const {g, p, e} = setup('pigeon', 1.0); e.hp = 1; e.inv = 0; C.damage(g, e, 50, 1, 3, false, p); const cs = g.coins.filter((c) => c.value > 0);
  check(cs.length > 0, `a foe drops coins (the old physics stays in core: a side-flying drop cost Market 8 points; the look is the view's)`); }
// street weapons: pipe, bottle, bin lid, sign (no knives, no guns): each wears in stages, breaks after its hits, hits as hard as its weight, and says so in an event
{ check(C.wearStage('pipe', 8) === 0 && C.wearStage('pipe', 4) === 1 && C.wearStage('pipe', 2) === 2 && C.wearStage('bottle', 3) === 0 && C.wearStage('bottle', 2) === 1 && C.wearStage('bottle', 1) === 2, 'a weapon is fresh, then worn, then nearly broken (by what is left of it)');
  check(['pipe', 'bottle', 'binlid', 'sign', 'baguette'].every((k) => C.OBJECT_KINDS[k].swing) && !Object.keys(C.OBJECT_KINDS).some((k) => /knife|gun|pistol|blade/.test(k)), 'the street weapons are swung things, and there are no knives or guns');
  const dmg = {}, hits = {};
  for (const kind of ['bottle', 'binlid', 'sign', 'pipe', 'baguette']) {
    const {g, p, e} = setup('baker', 1.7); hold(e); e.hp = e.max = 1e6; p.hold = {kind, hp: C.OBJECT_KINDS[kind].hp}; let n = 0, last = null;
    for (let k = 0; k < 14 && p.hold; k++) { const hp0 = e.hp; const ev = press(g, 'punch', 0.9); if (ev.some((v) => v.type === 'weaponhit')) { n++; last = ev.find((v) => v.type === 'weaponhit'); if (!dmg[kind]) dmg[kind] = hp0 - e.hp; } e.inv = 0; e.state = 'idle'; e.stun = 0; e.t = 9; p.inv = 0; p.state = 'idle'; p.move = null; p.x = e.x - 1.7; }
    hits[kind] = n;
  }
  { const {g, p, e} = setup('baker', 1.7); hold(e); p.hold = {kind: 'bottle', hp: 3}; const ev = [...run(g, 0.05, {move: 'hook'}), ...run(g, 0.7)]; check(ev.some((v) => v.type === 'swing' && v.move === 'swing'), 'the touch/arcade punch buttons swing what is in the hand (not only the old punch key)'); }
  { const {g, p, e} = setup('baker', 1.7); hold(e); p.hold = {kind: 'bottle', hp: 3}; const ev = [...run(g, 0.05, {move: 'kick'}), ...run(g, 0.7)]; check(ev.some((v) => v.type === 'swing' && v.move === 'toss') || !p.hold, 'a kick button throws it'); }
  check(hits.bottle === 3 && hits.binlid === 7 && hits.sign === 6 && hits.pipe === 8, `each breaks after its own number of hits: bottle ${hits.bottle}, lid ${hits.binlid}, sign ${hits.sign}, pipe ${hits.pipe}`);
  check(dmg.sign > dmg.pipe && dmg.pipe > dmg.binlid && dmg.binlid > dmg.baguette && dmg.baguette > dmg.bottle, `by weight: sign ${dmg.sign?.toFixed(1)} > pipe ${dmg.pipe?.toFixed(1)} > lid ${dmg.binlid?.toFixed(1)} > baguette ${dmg.baguette?.toFixed(1)} > bottle ${dmg.bottle?.toFixed(1)}`); }
{ const {g, p, e} = setup('baker', 9); hold(e);
  g.objects.push({id: 998, kind: 'crate', x: p.x + 1, z: p.z, hp: 2});
  press(g, 'kick', 0.6); check(g.objects.length === 1 && g.objects[0].hp === 1, 'a crate takes the first kick');
  press(g, 'kick', 0.6); check(!g.objects.length && g.coins.length + g.money > 0, 'and breaks on the second, with quarters'); }

// shops and stats
{ const g = C.newGame(), p = g.players[0];
  check(C.buy(g, p, 'dumpling', 'bun') === 'poor', 'no quarters, no bun');
  g.money = 500; p.hp = 50;
  check(C.buy(g, p, 'dumpling', 'bun') === 'ok' && p.stats.punch === 11 && p.hp === 75 && g.money === 494, 'a pork bun heals 25 and raises punch');
  C.buy(g, p, 'dumpling', 'pot'); check(p.stats.stamina === 13 && C.maxHp(p) > 120, 'the family pot raises stamina, and stamina raises max health');
  check(C.buy(g, p, 'books', 'spin') === 'ok' && p.moves.includes('spin') && p.special === 'spin', 'a book teaches Spin Cycle');
  check(C.buy(g, p, 'books', 'spin') === 'known', 'a book is bought once');
  C.STAT_NAMES.forEach((s) => check(Object.values(C.SHOPS).some((sh) => sh.items.some((i) => i.stats?.[s])), 'something sold raises ' + s)); }

// special moves hit both sides
{ const {g, p, e} = setup('baker', 1.2); hold(e);
  const b = addEnemy(g, 'baker', p.x - 1.2); hold(b);
  p.special = 'spin'; p.moves = ['spin'];
  press(g, 'special', 1.1);
  check(e.hp < C.KINDS.baker.hp && b.hp < C.KINDS.baker.hp, 'Spin Cycle hits both sides'); }

// enemies fight back
{ const g = C.newGame(); const p = g.players[0]; g.objects = [];
  let hurt = false;
  for (let i = 0; i < 60 * 40 && !hurt; i++) { C.step(g, DT, [{}]); hurt = p.hp < 120; }
  check(hurt, 'a pigeon walks up and lands a hit on someone standing still'); }

// the turn kick: reverse the stick and press a kick within 0.18 s
{ const mkT = (foeGap, flipDt) => { const {g, p, e} = setup('pigeon', foeGap); hold(e); p.face = 1; e.hp = 100;
    for (let i = 0; i < 12; i++) C.step(g, DT, [{x: 1}]); p.x = 20; for (let i = 0; i < 6; i++) { C.step(g, DT, [{x: 1}]); }
    for (let t = 0; t < flipDt; t += DT) C.step(g, DT, [{x: -1}]); C.step(g, DT, [{x: -1, kick: true}]); C.step(g, DT, [{x: -1}]); return {g, p, e}; };
  { const {g, p} = mkT(-1.0, 0.1); check(p.state === 'attack' && p.move === 'turnkick' && p.face === -1, 'reverse the stick, kick 0.1 s later: the spinning back kick, facing the stick afterwards'); }
  { const {g, p} = mkT(-1.0, 0.3); check(p.move !== 'turnkick', 'a kick 0.3 s after the reversal is the ordinary kick'); }
  { const {g, p, e} = mkT(1.1, 0.1); const hp0 = e.hp; run(g, 0.8); check(e.hp < hp0, 'the back kick hits a foe BEHIND the hero as well as the one in front (both sides)'); }
  check(C.MOVES.turnkick.dmg > C.MOVES.kick.dmg && C.MOVES.turnkick.a > C.MOVES.kick.a, 'a little slower and stronger than the normal kick'); }

// the foe's jump kick (a review: it sailed over a standing hero, 5 hits in 132 kicks)
{ const kick = (kind, gap, side) => { const {g, p, e} = setup(kind, gap); e.face = -1; e.state = 'attack'; e.move = 'jumpkick'; e.t = 0; e.hits = []; e.vx = e.vz = 0; e.jkWind = e.jkLand = C.JK_WIND; const hp0 = p.hp;
    for (let t = 0; t < 1.5; t += DT) { if (side && t > 0.2 && t < 0.3) p.z = 2 + side; C.step(g, DT, [{}]); } return p.hp < hp0; };
  for (const k of ['karate', 'presser']) check([1.0, 1.2, 1.4, 1.8].every((d) => kick(k, d, 0)), k + "'s jump kick hits a hero standing still 1.0 to 1.8 m away");
  check(!kick('karate', 1.2, 1.3) && !kick('presser', 1.2, 1.3), 'and a side step in the wind-up (1.3 m of depth) avoids it'); }

// a thrown foe who dies lying on the ground does not keep knocking his friends down
{ const {g, p, e} = setup('pigeon', 3); hold(e); const mate = addEnemy(g, 'pigeon', 21.2); hold(mate); mate.hp = 34;
  e.thrownBy = p.id; e.thrownHits = []; e.state = 'ko'; e.t = 0.5; e.y = 0; e.x = 20.5; e.vx = 0; e.hp = 0; C.step(g, DT, [{}]);
  check(e.thrownBy == null && mate.state !== 'down' && mate.hp === 34, 'a foe lying dead from a throw no longer bowls over the one next to him'); }

// the foe's health bar and the warning mark (a review: the bar sat full for half a Ledger fight; the "!" went out before the blow)
{ const g = C.newGame({area: 'ledger', x: 20}); const f = C.spawnForTest(g, 'karate', 25, 2);
  check(f.max > C.maxHp(f) && C.hpFrac(f) === 1, 'a Ledger Row foe spawns with 1.8x hp and its bar starts at exactly full (' + C.hpFrac(f) + ', the old maxHp-only fraction was ' + (f.hp / C.maxHp(f)).toFixed(2) + ')');
  f.hp = Math.round(f.max * 0.7); check(Math.abs(C.hpFrac(f) - 0.7) < 0.01, 'at 70% hp the bar says 70% (the old one still said full)');
  f.state = 'attack'; f.move = 'jab'; const w = C.moveFor(f).a;
  f.t = C.MOVES.jab.a + 0.1; check(w > C.MOVES.jab.a + 0.1 && C.warnLive(f), 'the mark is still up after the base wind-up, while the foe\'s real (longer) wind-up runs (' + w.toFixed(2) + ' s)');
  f.t = w + 0.1; check(!C.warnLive(f), 'and goes out once the blow can land');
  f.move = 'breaker'; check(C.warnHard(f), 'the guard breaker, which cannot be blocked, wears the red mark'); f.move = 'jab'; check(!C.warnHard(f), 'a jab wears the white one'); }

// losing, after the ending (a review found the next knock-out froze the game for good)
{ const {g, p, e} = setup(); hold(e);
  g.won = true; g.money = 90; p.hp = 1; C.damage(g, p, 50, -1, 3, false, e); run(g, 4);
  check(g.over && C.overPanelAllowed('play', 0), 'after the ending a knock-out ends the run and the "You went down" panel is allowed');
  check(!C.overPanelAllowed('won', 0) && !C.overPanelAllowed('play', 123), 'but not on top of the ending, nor while the ending is on its way');
  const t0 = g.t; run(g, 1); check(g.t === t0, 'step() stands still while g.over (so something must clear it)');
  check(C.keepGoing(g) && !g.over, 'Keep brawling / Keep playing: keepGoing revives, so the street moves again');
  const t1 = g.t; run(g, 0.5); check(g.t > t1, 'and the clock runs'); }

// losing
{ const {g, p, e} = setup(); hold(e);
  g.money = 90; p.hp = 1; C.damage(g, p, 50, -1, 3, false, e);
  run(g, 4); check(g.over, 'everyone knocked out ends the run');
  C.revive(g); check(!g.over && p.hp === C.maxHp(p) && g.money === 60 && g.area === 'spin', 'revive is at home, a third of the quarters lighter'); }

// the town
{ const ids = Object.keys(C.AREAS);
  for (const id of ids) { const A = C.AREAS[id];
    if (A.right) check(C.AREAS[A.right].left === id, `${id} -> ${A.right} and back again`);
    if (A.left) check(C.AREAS[A.left].right === id, `${id} <- ${A.left} and back again`); }
  const g = C.newGame(); g.spawnT = 1e9; g.progress.cleared = 1;   // the first street is won: before that its doors are shut (door.test.mjs)
  g.players[0].x = C.AREAS.spin.length - 1;
  run(g, 1.5, {x: 1}); check(g.area === 'market', 'walking off the right of Spin Street is Flourside Market');
  C.enterArea(g, 'ledger', C.AREAS.ledger.length - 1); g.spawnT = 1e9;
  run(g, 1.5, {x: 1}); check(g.area === 'ledger', 'Starch Tower is locked at first');
  g.beaten = ['bigcoo', 'crumb', 'auditor'];
  run(g, 3.5, {x: 1}); check(g.area === 'tower', 'and opens when the three leaders are down'); }

// bosses
for (const [area, boss] of [['yards', 'bigcoo'], ['market', 'crumb'], ['ledger', 'auditor'], ['tower', 'starch']]) {
  const g = C.newGame(); C.enterArea(g, area, 20);
  g.spawned = C.AREAS[area].total; g.spawnT = 0;
  C.step(g, DT, [{}]);
  const b = g.fighters.find((f) => f.kind === boss);
  check(b, `${boss} comes out when ${area}'s gang is spent`);
  b.state = 'idle'; C.damage(g, b, 1e6, 1, 5, true, g.players[0]);
  check(g.beaten.includes(boss), `${boss} is recorded as beaten`);
  if (boss === 'starch') check(g.won, 'beating Monsieur Starch wins the game');
}

// a gang's street starts gently: one at a time, then pairs, then the full crowd
for (const area of ['yards', 'market', 'ledger', 'tower']) {
  const g = C.newGame(); g.beaten = []; C.enterArea(g, area, 20);
  const p = g.players[0], most = [];
  let first = null;
  for (let t = 0; t < 120 && g.spawned < C.AREAS[area].total; t += DT) {
    p.inv = 9; p.hp = 999; C.step(g, DT, [{}]);
    const foes = g.fighters.filter((f) => f.team === 1 && f.state !== 'ko');
    if (first === null && foes.length) first = t;
    if (g.spawned) most[g.spawned - 1] = Math.max(most[g.spawned - 1] || 0, foes.length);
    // beat the oldest once the street has held this many for a while, so the next can come
    if (foes.length && Math.floor(t / DT) % 240 === 239) C.damage(g, Object.assign(foes[0], {inv: 0, state: 'idle'}), 1e6, 1, 5, true, p);
  }
  check(first >= 2.5, `${area}: nobody comes for the first moments after walking in (${first?.toFixed(1)} s)`);
  const end = {yards: 4, market: 6, ledger: 4, tower: 6}[area], stay = {market: 3, tower: 3}[area] || 2; check(end ? Math.max(...most) <= 6 && Math.max(...most.slice(0, end)) <= end && most[end] <= stay + 1 : Math.max(...most.slice(0, 3)) === 1, `${area}: ${end ? 'the first group is ' + end + ' men, the next comes while the last two or three still stand, never more than six' : 'the first three come one at a time'}: ${most}`);
  if (!end) check(Math.max(...most.slice(3, 6)) <= 2, `${area}: the next three come in pairs at most: ${most}`);
}

// two people trading punches keep a body's width between them
{ const apart = (a, b) => Math.abs(a.x - b.x);
  for (const [kind, gap] of [['pigeon', 0.3], ['baker', -0.2], ['bigcoo', 0.4]]) {
    const {g, p, e} = setup(kind, gap); hold(e);
    run(g, 0.6);
    const need = 0.42 * (C.KINDS.mags.size + C.KINDS[kind].size);
    check(apart(p, e) >= need, `${kind} standing on Mags is eased out to ${need.toFixed(2)} m: ${apart(p, e).toFixed(2)}`);
    check((e.x > p.x) === (gap > 0), `${kind} stays on the side it was on`);
  }
  for (const kind of Object.keys(C.KINDS).filter((k) => C.KINDS[k].team)) {
    const {g, p, e} = setup(kind, 0.3); hold(e);
    run(g, 0.8);
    const hp = e.hp; press(g, 'punch', 0.45);
    check(e.hp < hp, `a jab still reaches ${kind} from where they come to rest (${apart(p, e).toFixed(2)} m)`);
  }
  for (const kind of Object.keys(C.KINDS).filter((k) => C.KINDS[k].team && !C.KINDS[k].boss)) {
    const {g, p, e} = setup(kind, 0.3); hold(e);
    run(g, 0.8);
    const d = apart(p, e); run(g, 0.05, {grab: true}); run(g, 0.1);
    check(p.held === e.id, `${kind} can still be grabbed from where they come to rest (${d.toFixed(2)} m)`);
  }
  { const {g, p, e} = setup('pigeon', 1.0); hold(e); p.x = 0.6; e.x = 0.7; run(g, 0.6);
    check(apart(p, e) >= 0.75 && p.x >= 0.6, 'against the end of the street they still come apart'); }
  { const {g, p, e} = setup('pigeon', 0.3); hold(e); e.z = p.z + 1.5; const x = e.x; run(g, 0.6);
    check(e.x === x, 'someone further up the pavement is not pushed'); }
  { const {g, p, e} = setup('baker', 0.8); hold(e);
    run(g, 0.05, {grab: true}); run(g, 0.5);
    check(p.held === e.id && Math.abs(apart(p, e) - 0.75) < 0.01, 'somebody held by the collar is not pushed off'); }
  { const {g, p, e} = setup('pigeon', 0.3); hold(e); C.damage(g, e, 5, 1, 0, true, p); run(g, 0.5); e.vx = 0; const x = e.x; p.x = x; run(g, 0.3);
    check(e.state === 'down' && e.x === x, 'somebody lying on the ground is stepped over, not pushed'); }
}

// two players
{ const g = C.newGame(); g.spawnT = 1e9;
  const d = C.addPlayer(g, 'dez');
  for (let i = 0; i < 60; i++) C.step(g, DT, [{}, {x: 1}]);
  check(d.player === 1 && d.x > g.players[0].x + 2, 'player two walks on their own input'); }

// a knocked-out partner gets up when the other one reaches the next street
for (const [who, from, x, dir, to] of [[1, 'spin', C.AREAS.spin.length - 1, 1, 'market'], [0, 'market', 1, -1, 'spin']]) {
  const g = C.newGame(); g.progress.cleared = 1; C.addPlayer(g, 'dez'); C.enterArea(g, from, 20); g.spawnT = 1e9;
  const out = g.players[who], up = g.players[1 - who];
  out.inv = 0; out.hold = {kind: 'pipe', hp: 3}; C.damage(g, out, 1e6, 1, 3, false, null);
  for (let i = 0; i < 90; i++) C.step(g, DT, [{}, {}]);
  check(out.state === 'ko', `${C.KINDS[out.kind].name} stays down while the street is the same`);
  up.x = x;
  const inp = [{}, {}]; inp[1 - who] = {x: dir};
  for (let i = 0; i < 240 && g.area === from; i++) C.step(g, DT, inp);
  check(g.area === to, `the one still standing walks on to ${to}`);
  for (let i = 0; i < 200 && g.door; i++) C.step(g, DT, [{}, {}]);   // through the door and out the other side
  check(out.state === 'idle' && out.hp === Math.round(C.maxHp(out) / 2), `${C.KINDS[out.kind].name} is up again there, on half health`);
  check(up.hp === C.maxHp(up), `${C.KINDS[up.kind].name}'s own health is not touched`);
}

// two players arrive side by side, both faces showing, coming from either end
for (const [to, x] of [['market', 2], ['spin', C.AREAS.spin.length - 2], ['spin', undefined]]) {
  const g = C.newGame(); C.addPlayer(g, 'dez'); C.enterArea(g, to, x);
  const [a, b] = g.players, where = `${to} at ${x ?? 'the start'}`;
  check(Math.abs(a.x - b.x) >= 1.2, `${where}: a body and a half apart along the street (${Math.abs(a.x - b.x).toFixed(2)} m)`);
  check(Math.abs(a.z - b.z) >= 0.8, `${where}: and a step apart in depth`);
  check([a, b].every((p) => p.x >= 0.6 && p.x <= C.AREAS[to].length - 0.6), `${where}: both on the street`);
  for (let i = 0; i < 60; i++) C.step(g, DT, [{}, {}]);
  check(g.area === to, `${where}: standing still does not walk them back out`);
}

// the voxel bodies: every fighter has every part, small enough for a phone, and hollow to the renderer
import * as V from './voxel.js';
{ let most = 0;
  for (const kind of Object.keys(C.KINDS)) {
    check(V.LOOKS[kind], `${kind} has a look`);
    let drawn = 0, empty = [];
    for (const part of V.PART_NAMES) {
      const vox = V.voxelsFor(kind, part);
      if (vox.count < 20) empty.push(part);
      drawn += V.exposed(vox, new Uint8Array(vox.count).fill(1)).length;
    }
    check(!empty.length, `${kind}: every part is made of cubes ${empty}`);
    most = Math.max(most, drawn);
    check(drawn > 700 && drawn < 4200, `${kind}: ${drawn} cubes drawn`);
  }
  const vox = V.voxelsFor('mags', 'torso'), alive = new Uint8Array(vox.count).fill(1), before = V.exposed(vox, alive);
  check(before.length < vox.count, 'cubes with every side covered are not drawn');
  for (const n of before) alive[n] = 0;
  check(V.exposed(vox, alive).length > 0, 'knocking the outside off shows the cubes underneath');
}

// punches knock cubes off where they land
import {Debris} from './debris.js';
{ const {g, p, e} = setup('baker'); hold(e);
  const hit = press(g, 'punch', 0.45).find((v) => v.type === 'hit');
  check(hit && hit.move === 'jab' && hit.dir === 1 && hit.id === e.id, 'a hit says which move landed and from which side'); }
{ const body = () => ['torso', 'head'].map((name) => { const vox = V.voxelsFor('baker', name), dy = name === 'head' ? 0.75 : 0;
    return {vox, alive: new Uint8Array(vox.count).fill(1), toLocal: ([x, y, z]) => [x, y - dy, z]}; });
  let parts = body();
  let off = V.knock(parts, [0.3, 1.1, 0], 40);
  check(off.length === 40 && off.filter((o) => o.part === 1).length > 30, 'a blow to the face takes its cubes from the head');
  check(off.every((o) => !parts[o.part].alive[o.n]), 'and those cubes are gone');
  parts = body(); off = V.knock(parts, [0.4, 0.25, 0], 40);
  check(off.length === 40 && off.every((o) => o.part === 0), 'a blow to the ribs takes them from the torso');
  for (let i = 0; i < 400; i++) V.knock(parts, [0.3, 1.1, 0], 90);
  check(parts.every((pt) => pt.alive.reduce((s, v) => s + v, 0) >= pt.vox.count * V.KEEP), 'ordinary punishment never strips a part below its share');
  check(V.blowSize(3) === 14 && V.blowSize(12) > V.blowSize(6) && V.blowSize(999) === 90, 'a harder blow takes more, within limits'); }
{ let s = 1; const d = new Debris(400, () => (s = s * 16807 % 2147483647) / 2147483647);
  for (let i = 0; i < 300; i++) d.add(10, 1.5, 2, 0.05, 0xff0000, 1, 3);
  let top = 0;
  for (let t = 0; t < 600; t++) { d.step(1 / 60); for (let i = 0; i < 300; i++) top = Math.max(top, d.p[i * 3 + 1]); }
  check(top > 1.6, 'loose cubes fly up off the blow');
  check([...d.state.slice(0, 300)].every((v) => v === 2), 'and every one comes to rest');
  check([...Array(300)].every((_, i) => d.p[i * 3 + 1] >= 0.02 && d.p[i * 3 + 1] < 0.6), 'on the pavement or on each other, never under it');
  check(Math.max(...d.pile.values()) > 0.06, 'they pile up');
  check(!d.step(1 / 60), 'a settled pile costs nothing to step');
  for (let i = 0; i < 500; i++) d.add(10, 1.5, 2, 0.05, 1, 1, 3);
  check(d.count === 400, 'never more loose cubes than the cap');
  d.clear(); check(d.count === 0 && !d.pile.size, 'a new street starts clean'); }

// limbs break, and a fighter carries on with what is left
{ const {g, p, e} = setup('baker', 1.2); hold(e); e.hp = 5000;
  const ev = [];
  for (let i = 0; i < 12 && !ev.some((v) => v.type === 'limb'); i++) { e.state = 'idle'; e.inv = 0; C.damage(g, e, 9, 1, 0, false, {state: 'attack', move: 'jab'}); ev.push(...g.events); g.events = []; }
  const b = ev.find((v) => v.type === 'limb');
  check(b && /^arm/.test(b.limb) && b.id === e.id, 'enough jabs break an arm');
  check(C.broken(e, b.limb) && !C.broken(e, 'legR') && !C.broken(e, 'legL'), 'and leave the legs alone'); }
{ const {g, p, e} = setup('baker', 1.2); hold(e); e.hp = 5000;
  for (let i = 0; i < 12; i++) { e.state = 'idle'; e.inv = 0; C.damage(g, e, 9, 1, 0, false, {state: 'attack', move: 'kick'}); }
  check(C.broken(e, 'legR') && C.broken(e, 'legL') && !C.broken(e, 'armR'), 'kicks break legs'); }
{ const {g, p, e} = setup('baker', 1.2); hold(e); e.hp = 5000;
  run(g, 0.05, {block: true});
  for (let i = 0; i < 40; i++) { p.state = 'block'; p.inv = 0; p.hp = 120; C.damage(g, p, 9, -1, 0, false, {state: 'attack', move: 'jab'}); }
  check(!C.broken(p, 'armR') && !C.broken(p, 'armL'), 'a blocked punch breaks nothing'); }
const snap = (f, ...ls) => { for (const l of ls) f.limbs[l] = 0; };
const swings = (ev) => ev.filter((v) => v.type === 'swing').map((v) => v.move);
{ const {g, p, e} = setup('baker', 9); hold(e); snap(p, 'armL');
  const m = []; for (let i = 0; i < 3; i++) m.push(...swings(press(g, 'punch', 0.6)));
  check(!m.includes('jab') && m.length === 3, 'no left arm, no jab: ' + m); }
{ const {g, p, e} = setup('baker', 9); hold(e); snap(p, 'armR');
  const m = []; for (let i = 0; i < 3; i++) m.push(...swings(press(g, 'punch', 0.6)));
  check(m.join() === 'jab,jab,jab', 'no right arm, only jabs: ' + m); }
{ const {g, p, e} = setup('baker', 9); hold(e); snap(p, 'armR', 'armL');
  check(swings(press(g, 'punch', 0.6)).join() === 'headbutt', 'no arms: punch is a headbutt');
  check(swings(press(g, 'kick', 0.6)).join() === 'kick', 'no arms: kicking still works'); }
{ const {g, p, e} = setup('baker', 1.0); hold(e); snap(p, 'armR', 'armL');
  run(g, 0.05, {grab: true}); run(g, 0.2);
  check(p.held == null, 'no arms: nobody can be grabbed');
  g.objects.push({id: 997, kind: 'pipe', x: p.x, z: p.z, hp: 8}); e.x = p.x + 9;
  run(g, 0.05, {grab: true}); run(g, 0.2);
  check(!p.hold && g.objects.length === 1, 'no arms: nothing can be picked up'); }
{ const {g, p, e} = setup('baker', 9); hold(e); snap(p, 'armL');
  g.objects.push({id: 996, kind: 'crate', x: p.x, z: p.z, hp: 2});
  run(g, 0.05, {grab: true}); run(g, 0.2);
  check(!p.hold, 'one arm cannot lift a crate');
  g.objects = [{id: 995, kind: 'pipe', x: p.x, z: p.z, hp: 8}];
  run(g, 0.05, {grab: true}); run(g, 0.2);
  check(p.hold?.kind === 'pipe', 'but it can hold a pipe'); }
{ const {g, p, e} = setup('baker', 9); hold(e);
  p.hold = {kind: 'pipe', hp: 8}; p.limbs.armR = 1; p.inv = 0;
  C.damage(g, p, 30, -1, 0, false, {state: 'attack', move: 'cross'}); p.limbs.armR = 0; run(g, 0.6);
  check(!p.hold && g.objects.some((o) => o.kind === 'pipe'), 'losing the right arm drops what it held'); }
{ const far = (ls) => { const {g, p, e} = setup('baker', 9); hold(e); snap(p, ...ls); const x = p.x; run(g, 1, {x: -1}); return x - p.x; };
  const two = far([]), one = far(['legR']), none = far(['legR', 'legL']);
  check(one < two * 0.7 && one > 1, `one leg hops along slower (${one.toFixed(1)} m against ${two.toFixed(1)})`);
  check(none < one * 0.75 && none > 0.5, `no legs drags along slower still (${none.toFixed(1)} m)`); }
{ const {g, p, e} = setup('baker', 9); hold(e); snap(p, 'legR', 'legL');
  run(g, 0.05, {jump: true}); run(g, 0.15);
  check(p.y === 0, 'no legs, no jumping');
  check(swings(press(g, 'kick', 0.6)).join() === 'headbutt', 'no legs: kick is a headbutt'); }
for (const [lost, never] of [[['armR', 'armL'], ['jab', 'cross', 'upper']], [['legR', 'legL'], ['kick', 'jumpkick']]]) {
  const g = C.newGame(); g.objects = []; const p = g.players[0];
  C.enterArea(g, 'ledger', 20); g.objects = []; g.spawnT = 0;
  C.step(g, DT, [{}]); for (let i = 0; i < 400 && !g.fighters.some((f) => f.team); i++) C.step(g, DT, [{}]);
  const f = g.fighters.find((o) => o.team); f.kind = 'karate'; g.spawnT = 1e9; snap(f, ...lost);
  const used = new Set();
  for (let i = 0; i < 60 * 90; i++) { p.hp = 120; p.inv = 0; p.state = 'idle'; p.limbs = C.freshLimbs(p); f.hp = 66; C.step(g, DT, [{}]); for (const m of swings(g.events)) used.add(m); }
  check(used.size && never.every((m) => !used.has(m)), `an accountant without ${lost.join(' and ')} still fights, with ${[...used]}`);
}
{ const g = C.newGame(), p = g.players[0]; snap(p, 'armR', 'legL');
  C.rest(g); check(!C.broken(p, 'armR') && !C.broken(p, 'legL'), "Nana's puts your arms and legs back");
  snap(p, 'armL'); g.money = 100; C.buy(g, p, 'dumpling', 'bun');
  check(!C.broken(p, 'armL'), 'so does a pork bun');
  snap(p, 'armL'); C.buy(g, p, 'gym', 'grip');
  check(C.broken(p, 'armL'), 'a tonic that is not food does not');
  snap(p, 'armR'); C.revive(g); check(!C.broken(p, 'armR'), 'and getting back up after a knock-out'); }

// a limb that comes off lies in the street, and can be picked up and swung
{ const {g, p, e} = setup('baker', 1.2); hold(e); e.hp = 5000; e.limbs.armR = e.limbs.armL = 1;
  C.damage(g, e, 9, 1, 0, false, {state: 'attack', move: 'jab'});
  const arm = g.objects.find((o) => o.kind === 'arm');
  check(arm && arm.of === 'baker', "a broken arm is left in the street, and it is still the baker's");
  e.state = 'idle'; e.inv = 0; C.damage(g, e, 9, 1, 0, false, {state: 'attack', move: 'kick'}); e.limbs.legR = e.limbs.legL = 1; e.state = 'idle'; e.inv = 0;
  C.damage(g, e, 9, 1, 0, false, {state: 'attack', move: 'kick'});
  check(g.objects.some((o) => o.kind === 'leg' && o.of === 'baker'), 'and so is a leg'); }
{ const {g, p, e} = setup('baker', 9); hold(e);
  g.objects.push({id: 994, kind: 'arm', of: 'pigeon', x: p.x, z: p.z, hp: 4});
  run(g, 0.05, {grab: true}); run(g, 0.2);
  check(p.hold?.kind === 'arm' && p.hold.of === 'pigeon', 'grab picks up an arm');
  e.x = p.x + 1.7; e.z = p.z; e.hp = C.KINDS.baker.hp;
  const ev = press(g, 'punch', 0.7);
  check(ev.some((v) => v.type === 'swing' && v.move === 'swing') && e.hp < C.KINDS.baker.hp, 'and you can hit people with it'); }
{ const {g, p, e} = setup('baker', 9); hold(e);
  p.hold = {kind: 'leg', of: 'karate', hp: 4}; p.inv = 0;
  C.damage(g, p, 5, -1, 3, true, e);
  check(g.objects.some((o) => o.kind === 'leg' && o.of === 'karate'), 'knocked down, it drops and is still the same leg'); }
{ const {g, p, e} = setup('baker', 9); hold(e);
  for (let i = 0; i < 30; i++) { const f = addEnemy(g, 'pigeon', 40); f.frozen = true; f.hp = 5000; f.limbs.armR = f.limbs.armL = 1; C.damage(g, f, 9, 1, 0, false, {state: 'attack', move: 'jab'}); }
  check(g.objects.filter((o) => o.kind === 'arm' || o.kind === 'leg').length === 12, 'a street holds a dozen loose limbs at most'); }

// floppy bodies
import {Ragdoll, BODY_STICKS, BODY_PARTS, BODY_MASS, bodyLimits} from './ragdoll.js';
{ const pts = [[0, .8, 2], [0, 1.4, 2], [0, 1.75, 2], [0, 1.35, 2.35], [0, 1.35, 1.65], [0, 1.05, 2.35], [0, 1.05, 1.65], [0, .75, 2.35], [0, .75, 1.65], [0, .76, 2.14], [0, .76, 1.86], [0, .42, 2.14], [0, .42, 1.86], [0, .1, 2.14], [0, .1, 1.86]].map((q) => [...q, 0.1]);
  const lim = bodyLimits(pts), d = new Ragdoll(pts, BODY_STICKS, (i) => [pts[i][1] * 3, 2, 0], {mass: BODY_MASS, limits: lim});
  { const w = new Ragdoll(pts, BODY_STICKS, (i) => [pts[i][1] * 5, 4, i % 2 ? 2 : -2], {mass: BODY_MASS, limits: lim});
    let worst = 0, moved = 0;
    for (let t = 0; t < 180; t++) {
      w.step(1 / 60);
      for (const [a, c, lo] of lim.slice(0, 4)) worst = Math.max(worst, lo - Math.hypot(w.p[a * 3] - w.p[c * 3], w.p[a * 3 + 1] - w.p[c * 3 + 1], w.p[a * 3 + 2] - w.p[c * 3 + 2]));
      moved = Math.max(moved, w.p[0]);
    }
    check(worst < 0.06, `thrown hard, elbows and knees stay in human range (worst ${worst.toFixed(3)} m)`);
    check(moved > 0.8, `and the body really travels (${moved.toFixed(1)} m)`); }
  check(Object.keys(BODY_PARTS).sort().join() === [...V.PART_NAMES].sort().join(), 'every voxel part hangs on the ragdoll');
  for (let t = 0; t < 60 * 7; t++) d.step(1 / 60);
  check(d.asleep, 'a knocked-out body comes to rest');
  check(d.p[2 * 3 + 1] < 0.7, `lying down, head at ${d.p[7].toFixed(2)} m`);
  check([...Array(15)].every((_, i) => d.p[i * 3 + 1] >= 0.09), 'no part of it is under the pavement');
  check(d.sticks.every(([a, b, len]) => Math.abs(Math.hypot(d.p[a * 3] - d.p[b * 3], d.p[a * 3 + 1] - d.p[b * 3 + 1], d.p[a * 3 + 2] - d.p[b * 3 + 2]) - len) < len * 0.12 + 0.02), 'and it has not stretched');
  check(!d.step(1 / 60), 'asleep, it costs nothing'); }

// street furniture breaks
for (const kind of ['barrel', 'planter']) {
  const {g, p, e} = setup('baker', 9); hold(e);
  g.objects.push({id: 993, kind, x: p.x + 1, z: p.z, hp: C.OBJECT_KINDS[kind].hp});
  const ev = [];
  for (let i = 0; i < 6 && g.objects.some((o) => o.id === 993); i++) ev.push(...press(g, 'kick', 0.6));
  check(ev.some((v) => v.type === 'break' && v.kind === kind), `a ${kind} can be kicked to pieces`);
  check(Object.values(C.AREAS).some((A) => A.objects.some((o) => o[0] === kind)), `and there are ${kind}s in the town`);
}
for (const kind of Object.keys(C.OBJECT_KINDS).filter((k) => k !== 'arm' && k !== 'leg')) {
  const vox = V.objectVoxels(kind);
  check(vox.count > 15 && vox.count < 2500, `the ${kind} is made of ${vox.count} voxels`);
}

// a hard road that can be walked: progress is kept, dumplings drop, a leader's entrance is a breather
{ const g = C.newGame(); C.enterArea(g, 'yards', 20); g.spawnT = 1e9;
  for (let i = 0; i < 5; i++) { const f = addEnemy(g, 'pigeon', 30); C.damage(g, f, 1e6, 1, 5, true, g.players[0]); }
  C.revive(g); C.enterArea(g, 'yards', 20);
  check(g.spawned === 5, 'after a knock-out the five pigeons already beaten stay beaten'); }
{ const {g, p, e} = setup('pigeon', 9); hold(e);
  const heal = [];
  for (let i = 0; i < 9; i++) { g.coins = []; const f = addEnemy(g, 'pigeon', 30); C.damage(g, f, 1e6, 1, 5, true, p); heal.push(g.coins.some((c) => c.heal)); }
  check(heal.filter(Boolean).length === 3, 'every third fighter down drops a dumpling');
  p.hp = 40; g.coins = [{id: 1, x: p.x, z: p.z, y: 0.2, vx: 0, vz: 0, vy: 0, value: 0, heal: 30, t: 1}];
  run(g, 0.2); check(p.hp === 70 && !g.coins.length, 'and walking over it gives 30 health back'); }
{ const g = C.newGame(); C.enterArea(g, 'yards', 20); const p = g.players[0];
  p.hp = 20; g.spawned = C.AREAS.yards.total; g.spawnT = 0;
  C.step(g, DT, [{}]);
  check(p.hp === 20 + Math.round(C.maxHp(p) * 0.4), 'you catch your breath as the leader walks on'); }
{ const hp = (n) => { const g = C.newGame(); if (n === 2) C.addPlayer(g, 'dez'); C.enterArea(g, 'yards', 20); g.spawned = 99; g.spawnT = 0; C.step(g, DT, [{}, {}]); return g.fighters.find((f) => f.kind === 'bigcoo').hp; };
  check(hp(2) === Math.round(hp(1) * 1.5), 'with two players a leader is half as tough again'); }
{ const g = C.newGame(); C.enterArea(g, 'yards', 20); g.spawned = 99; g.spawnT = 0; C.step(g, DT, [{}]);
  let b = g.fighters.find((f) => f.kind === 'bigcoo'); const full = b.hp; b.hp = Math.round(full * 0.2);
  C.revive(g); C.enterArea(g, 'yards', 20); g.spawned = 99; g.spawnT = 0; C.step(g, DT, [{}]);
  b = g.fighters.find((f) => f.kind === 'bigcoo');
  check(Math.abs(b.hp - full * 0.28) < 2, `a leader left on a fifth has only caught a little breath at the rematch: ${b.hp} of ${full}`); }
{ const g = C.newGame(); C.enterArea(g, 'yards', 20); g.spawned = 99; g.spawnT = 0; C.step(g, DT, [{}]);
  const b = g.fighters.find((f) => f.kind === 'bigcoo'); g.coins = [];
  b.inv = 0; C.damage(g, b, b.max * 0.1, 1, 0, false, null); check(!g.coins.some((c) => c.heal), 'a scratch on a leader shakes nothing loose');
  b.inv = 0; b.state = 'idle'; C.damage(g, b, b.max * 0.12, 1, 0, false, null); check(g.coins.filter((c) => c.heal).length === 1, 'every fifth of a leader knocked off shakes a dumpling loose'); }
{ const g = C.newGame(); C.addPlayer(g, 'dez'); C.enterArea(g, 'yards', 20); g.spawned = 99; g.spawnT = 0; C.step(g, DT, [{}, {}]);
  const b = g.fighters.find((f) => f.kind === 'bigcoo'); b.inv = 0; C.damage(g, b, 1e6, 1, 5, true, g.players[0]);
  check(g.players.every((q) => ['punch', 'kick', 'strength', 'defence', 'stamina'].every((k) => q.stats[k] === 14)), 'beating a leader toughens both players up for the next one'); }
import {fullRun} from './tests/fullrun.mjs';
for (const [players, seed] of [[2, 7919], [2, 15838], [2, 23757]]) {
  const r = fullRun(players, seed);
  check(r.won, `two players can finish the whole game (seed ${seed}: ${r.won ? r.minutes.toFixed(1) + ' min, knocked out ' + r.downs + ' times' : 'stuck at ' + r.stuckAt})`);
}

// a blow takes its voxels from the part of the body it lands on
{ const seen = new Set();
  for (const move of ['jab', 'cross', 'upper', 'kick', 'jumpkick', 'swing']) {
    const {g, p, e} = setup('baker', 1.2); hold(e); e.hp = 1e6; e.limbs = {armR: 1e6, armL: 1e6, legR: 1e6, legL: 1e6};
    const mine = new Set();
    for (let i = 0; i < 24; i++) { e.state = 'idle'; e.inv = 0; e.y = 0; g.events = []; C.damage(g, e, 5, 1, 0, false, {state: 'attack', move}); const h = g.events.find((v) => v.type === 'hit'); mine.add(h.zone); seen.add(h.zone); }
    if (move === 'kick') check(['thighR', 'thighL', 'shinR', 'shinL'].every((z) => mine.has(z)), 'kicks take voxels off both thighs and both shins: ' + [...mine]);
    if (move === 'jab') check(mine.has('head') && [...mine].some((z) => /^(fore|upper)/.test(z)), 'jabs take them off the head and the arms: ' + [...mine]);
  }
  check(V.PART_NAMES.every((n) => seen.has(n)), 'between them, punches and kicks reach every part of the body: ' + [...seen]); }
{ const {g, p, e} = setup('baker', 1.2); hold(e); e.hp = 1e6; e.limbs.armR = 0; e.limbs.armL = 0;
  const z = new Set();
  for (let i = 0; i < 30; i++) { e.state = 'idle'; e.inv = 0; g.events = []; C.damage(g, e, 1, 1, 0, false, {state: 'attack', move: 'jab'}); z.add(g.events.find((v) => v.type === 'hit').zone); }
  check(![...z].some((n) => /^(fore|upper)/.test(n)), 'nothing comes off an arm that is already gone'); }
{ const {g, p, e} = setup('baker', 1.2); hold(e);
  p.state = 'block'; p.face = 1; p.inv = 0; g.events = [];
  C.damage(g, p, 12, -1, 0, false, {state: 'attack', move: 'jab'});
  const b = g.events.find((v) => v.type === 'block');
  check(b && b.id === p.id && /^fore/.test(b.zone), 'a blocked punch chips the forearms'); }

// versus: the two players against each other, first to two rounds
{ const g = C.newGame({versus: true}), [a, b] = g.players;
  check(g.players.length === 2 && a.team !== b.team && g.area === 'pit', 'versus puts Mags and Dez on opposite sides in the pit');
  for (let i = 0; i < 60 * 8; i++) C.step(g, DT, [{}, {}]);
  check(!g.fighters.some((f) => f.team === 1), 'no gang comes into the pit');
  b.x = a.x + 1.1; b.z = a.z; a.inv = b.inv = 0; a.face = 1; const hp = b.hp;
  for (let i = 0; i < 40; i++) C.step(g, DT, [{punch: i < 4}, {}]);
  check(b.hp < hp, 'Mags can hit Dez');
  const ko = (f) => { f.inv = 0; f.state = 'idle'; f.y = 0; C.damage(g, f, 1e6, 1, 3, true, null); };
  const wait = (s) => { const ev = []; for (let i = 0; i < 60 * s; i++) { C.step(g, DT, [{}, {}]); ev.push(...g.events); } return ev; };
  ko(b); let ev = wait(1);
  check(ev.some((v) => v.type === 'round' && v.winner === 0) && g.versus.wins.join() === '1,0', 'a knockout is a round for the one still standing');
  wait(4);
  check(b.state !== 'ko' && b.hp === C.maxHp(b) && !g.over, 'then both are on their feet again at full health');
  ko(a); wait(5);
  check(g.versus.wins.join() === '1,1', 'rounds are counted for each side');
  ko(b); ev = wait(5);
  check(ev.some((v) => v.type === 'match' && v.winner === 0) && g.versus.over, 'the second round won is the match');
  wait(6); check(g.versus.wins.join() === '2,1', 'and nothing more is counted after it'); }

// a block on time staggers the attacker and opens one heavy hit
const meet = (move, blockFor, kind = 'baker') => {
  const {g, p, e} = setup(kind, 1.1); hold(e);
  Object.assign(e, {state: 'attack', move, t: C.MOVES[move].a, hits: []});
  Object.assign(p, {state: 'block', t: blockFor, face: 1}); g.events = [];
  C.damage(g, p, 12, -1, 2, !!C.MOVES[move].down, e);
  return {g, p, e, ev: g.events};
};
{ const {g, p, e, ev} = meet('jab', 0.1);
  check(ev.some((v) => v.type === 'parry') && p.hp === 120, 'a jab blocked on time costs nothing');
  check(e.state === 'hurt' && e.stagger > 0.8, 'and the attacker is staggered');
  run(g, 0.6); check(e.state === 'hurt', 'they are still reeling half a second later');
  e.inv = 0; const hp = e.hp; C.damage(g, e, 10, 1, 0, false, p);
  check(Math.abs((hp - e.hp) - 18) < 0.5, 'the hit that follows is a heavy one');
  e.inv = 0; e.state = 'idle'; e.chainN = 0; const hp2 = e.hp; C.damage(g, e, 10, 1, 0, false, p);
  check(Math.abs((hp2 - e.hp) - 10) < 0.5, 'and only that one'); }
{ const {e, ev} = meet('upper', 0.15); check(ev.some((v) => v.type === 'parry') && e.state === 'hurt', 'an uppercut can be blocked on time too'); }
{ const {e, ev} = meet('jab', 1.2); check(!ev.some((v) => v.type === 'parry') && e.state === 'attack', 'a block held up since before the punch is only a block'); }
{ const {p, ev} = meet('charge', 0.1, 'bigcoo'); check(!ev.some((v) => v.type === 'parry') && p.hp < 120, 'a charge cannot be turned away'); }
import {compare} from './tests/duel.mjs';
{ const r = compare(12);
  check((r.block > r.mash && r.blockDone > r.mashDone) || (r.blockDone >= r.mashDone && r.blockHp > r.mashHp + 3), `on the same two streets the blocker does better than the jab masher: ${r.block.toFixed(0)} s against ${r.mash.toFixed(0)} s, finishing ${r.blockDone} against ${r.mashDone}, health left ${r.blockHp.toFixed(0)} against ${r.mashHp.toFixed(0)}`); }

// until the first leader falls, only two come at you at a time
const pressure = (beaten) => {
  const g = C.newGame(); g.beaten = beaten; C.enterArea(g, 'market', 30); g.spawnT = 1e9;
  const p = g.players[0];
  const foes = [31.6, 32.4, 28.2, 27.4].map((x) => addEnemy(g, 'karate', x));
  foes.forEach((f) => { f.think = 0; });
  let most = 0;
  for (let i = 0; i < 60 * 45; i++) {
    p.hp = 120; p.inv = 0; p.x = 30; p.z = 2; p.state = 'idle'; p.t = 0; foes.forEach((f) => { f.hp = 54; });
    C.step(g, DT, [{}]);
    most = Math.max(most, g.fighters.filter((f) => f.team === 1 && (f.state === 'attack' || (f.goal && f.goal.move))).length);
  }
  return most;
};
check(pressure([]) === 2, `four suits, no leader down yet: never more than two coming in (${pressure([])})`);
check(pressure(['bigcoo']) > 2, 'after the first leader falls they crowd you');

// waves: the screen locks until they are down, then GO
{ const g = C.newGame(); C.enterArea(g, 'ledger', 25); const p = g.players[0], ev = [];
  const run1 = (s, inp = {}) => { for (let i = 0; i < 60 * s; i++) { p.hp = 120; p.inv = 9; C.step(g, DT, [inp]); ev.push(...g.events); } };
  check(!g.lock, 'a street is open when you walk in');
  run1(5);
  check(g.lock && g.lock.lo < 25 && g.lock.hi > 25, 'the first man through locks the screen around you');
  run1(8, {x: 1}); check(p.x <= g.lock.hi + 0.01, 'you cannot walk out of a fight to the right');
  run1(10, {x: -1}); check(p.x >= g.lock.lo - 0.01, 'or to the left');
  for (let k = 0; k < 40 && !ev.some((v) => v.type === 'go'); k++) {
    for (const f of g.fighters) if (f.team === 1 && f.state !== 'ko') { f.inv = 0; f.state = 'idle'; C.damage(g, f, 1e6, 1, 5, true, p); }
    ev.push(...g.events); run1(1);
  }
  check(g.spawned === 4, `the first wave is four; whoever beats them all at one stroke gets his breath before the next: ${g.spawned}`);
  check(ev.some((v) => v.type === 'go') && !g.lock, 'with the last of them down it says GO and the screen unlocks');
  const x = p.x; run1(2, {x: 1}); check(p.x > x + 3, 'and you can walk on');
  run1(12);
  check(g.spawned > 4 && g.lock, 'further on the next wave comes and locks it again'); }
{ const g = C.newGame(); C.enterArea(g, 'market', 25); for (let i = 0; i < 300; i++) { g.players[0].inv = 9; C.step(g, DT, [{}]); }
  C.revive(g); check(!g.lock, 'going down unlocks the street'); }

// a leader has a second phase
{ const g = C.newGame(); C.enterArea(g, 'yards', 20); g.spawned = 99; g.spawnT = 0; C.step(g, DT, [{}]);
  const b = g.fighters.find((f) => f.kind === 'bigcoo'), p = g.players[0];
  b.inv = 0; g.events = []; C.damage(g, b, b.max * 0.3, 1, 0, false, p);
  check(!b.enraged && !g.events.some((v) => v.type === 'phase'), 'above half health a leader fights as normal');
  p.x = b.x - 1.4; p.z = b.z; p.inv = 0; b.inv = 0; b.state = 'idle'; g.events = [];
  C.damage(g, b, b.max * 0.25, 1, 0, false, p);
  check(b.enraged && g.events.some((v) => v.type === 'phase'), 'under half health they turn');
  check(b.inv >= 0.9 && p.state === 'hurt' && p.vx < -3, 'the turn cannot be interrupted, and it throws you back');
  check(g.fighters.filter((f) => f.team === 1 && !C.KINDS[f.kind].boss && f.state !== 'ko').length === 2, 'two of the gang come running');
  b.inv = 0; b.state = 'idle'; g.events = []; C.damage(g, b, 5, 1, 0, false, p);
  check(!g.events.some((v) => v.type === 'phase'), 'it happens once'); }

// the close-up buttons throw the strike they name
for (const move of ['jab', 'cross', 'hook', 'upper', 'body', 'kick', 'front']) {
  const {g, p, e} = setup('baker', 1.2); hold(e); e.hp = 999;
  const ev = [...run(g, 0.05, {move}), ...run(g, 1)];
  check(ev.some((v) => v.type === 'swing' && v.move === move) && e.hp < 999, `the ${move} button throws a ${move}, and it lands`);
}

// the fighter a player picked stays picked
{ const g = C.newGame(); g.players[0].look = 'auditor';
  const h = C.newGame(); C.loadData(h, JSON.parse(JSON.stringify(C.saveData(g))));
  check(h.players[0].look === 'auditor', 'the fighter you picked comes back with your save'); }

// juggles and wall bounces
{ const {g, p, e} = setup('baker', 1.2); hold(e); e.hp = 999;
  C.damage(g, e, 10, 1, 3, true, p); run(g, 0.32);
  check(e.state === 'down' && e.y > 0.4, 'a heavy hit puts them in the air');
  let n = 0;
  for (let i = 0; i < 6; i++) { e.y = 1; if (C.damage(g, e, 10, 1, 1, false, p)) n++; }
  check(n === 3 && e.state === 'down' && e.vy > 0, `they can be hit three more times before they land, and each one lifts them: ${n}`);
  e.y = 0; e.vy = 0; check(!C.damage(g, e, 10, 1, 1, false, p), 'once they are on the ground it is over'); }
{ const {g, p, e} = setup('baker', 1.2); hold(e); e.hp = 999;
  p.x = 30; e.x = C.AREAS.spin.length - 1.4;   // the end of the street is a wall, like a locked screen's edge
  C.damage(g, e, 10, 1, 9, true, p);
  const hp = e.hp, ev = []; let back = false;
  for (let i = 0; i < 90; i++) { C.step(g, DT, [{}]); ev.push(...g.events); if (e.vx < -0.5) back = true; }
  check(back && e.x <= C.AREAS.spin.length, 'knocked into the edge of the screen, they bounce back off it');
  check(e.hp === hp - 6 && ev.filter((v) => v.type === 'thud').length >= 1, 'the bounce hurts, once'); }

// score and rank for each fight
check(C.grade({secs: 20, hurt: 0, parries: 2}).rank === 'S', 'quick, untouched, with counters: S');
check(C.grade({secs: 45, hurt: 40, parries: 0}).rank === 'B', 'a fair fight: B');
check(C.grade({secs: 140, hurt: 220, parries: 0}).rank === 'C', 'a long beating: C');
check(C.grade({secs: 20, hurt: 0, parries: 0}).score > C.grade({secs: 20, hurt: 60, parries: 0}).score, 'getting hit costs points');
{ const g = C.newGame(); C.enterArea(g, 'market', 25); const p = g.players[0], ev = [];
  for (let k = 0; k < 120 && !ev.some((v) => v.type === 'rank'); k++) {
    for (const f of g.fighters) if (f.team === 1 && f.state !== 'ko') { f.inv = 0; f.state = 'idle'; f.y = 0; C.damage(g, f, 1e6, 1, 5, true, p); }
    ev.push(...g.events);
    for (let i = 0; i < 30; i++) { p.inv = 9; C.step(g, DT, [{}]); ev.push(...g.events); }
  }
  const r = ev.find((v) => v.type === 'rank');
  check(r && 'SABC'.includes(r.rank) && g.score === r.score && g.score > 0, 'putting a wave down gives a rank, and the score is added up'); }

// the special: everybody has one, it costs health, and hitting people wins that health back
{ const {g, p, e} = setup('baker', 9); hold(e);
  const ev = press(g, 'special', 1.2);
  check(ev.some((v) => v.type === 'swing' && v.move === 'spin'), 'a fighter who has bought nothing still has a special');
  check(p.hp === 106 && p.grey === 14, 'it costs 14 health, and that 14 can be won back');
  e.x = p.x + 1.1; e.z = p.z; e.hp = 999; e.inv = 0; p.face = 1; p.combo = 0; p.comboT = 0;
  press(g, 'kick', 0.9);
  check(p.hp > 106 && p.hp <= 120 && p.grey < 14, `landing a kick wins some back: ${p.hp}`);
  const before = p.hp; p.inv = 0; p.state = 'idle'; C.damage(g, p, 5, -1, 0, false, e);
  check(p.grey === 0 && p.hp < before, 'being hit first loses the rest'); }

// a friend who has dropped out of an online game is out of the fight until they are back
{ const g = C.newGame(); const d = C.addPlayer(g, 'dez'); g.spawnT = 1e9; d.away = true; d.inv = 0; d.x = 20;
  check(!C.damage(g, d, 50, 1, 3, false, null) && d.hp === C.maxHp(d), 'nobody can hit a player who is away');
  const e = addEnemy(g, 'pigeon', 21); e.think = 0; g.players[0].x = 30; g.players[0].inv = 99;
  for (let i = 0; i < 90; i++) C.step(g, DT, [{}, {}]);
  check(e.vx > 0 || e.x > 21, 'the gang goes for the player who is still here');
  const p = g.players[0]; p.inv = 0; p.state = 'idle'; C.damage(g, p, 1e6, 1, 3, false, null);
  for (let i = 0; i < 60 * 4; i++) C.step(g, DT, [{}, {}]);
  check(g.over, 'if the one who is here goes down, the game is over even though the other never fell');
  C.revive(g); d.away = false; d.inv = 0; check(C.damage(g, d, 5, 1, 0, false, null), 'back again, they are back in the fight'); }

// save
{ const g = C.newGame(); g.spawned = 99; g.money = 77; g.beaten = ['bigcoo']; g.players[0].stats.kick = 19; g.players[0].moves = ['slam']; g.players[0].special = 'slam';
  const h = C.newGame(); C.loadData(h, JSON.parse(JSON.stringify(C.saveData(g))));
  check(h.money === 77 && h.beaten.join() === 'bigcoo' && h.players[0].stats.kick === 19 && h.players[0].special === 'slam', 'a save comes back as it was');
  let threw = false; try { C.loadData(h, {nope: 1}); } catch { threw = true; }
  check(threw, 'a save that is not ours is refused'); }

{ C.setBelt(true);
  const g = C.newGame({area: 'market'}), p = g.players[0];
  check(g.objects.length === C.AREAS.market.objects.length, 'the belt street has its crates and weapons on it');
  const box = g.objects.find((o) => o.kind === 'crate');
  g.spawnT = 1e9; g.objects = [box]; box.hp = 1; p.x = box.x - 1; p.z = box.z; p.face = 1;
  C.step(g, 1 / 60, [{punch: true}]);
  for (let i = 0; i < 40 && g.objects.length; i++) C.step(g, 1 / 60, [{}]);
  check(!g.objects.length && g.coins.some((c) => c.heal === 25), 'a smashed crate has food in it');
  C.setBelt(false); }

{ // turning round: you face whoever you are fighting
  const setup = () => {
    const g = C.newGame({area: 'yards'}), p = g.players[0];
    g.spawnT = 0; p.x = 30;
    for (let i = 0; i < 600 && !g.fighters.some((f) => f.team === 1); i++) C.step(g, 1 / 60, [{}]);
    const e = g.fighters.find((f) => f.team === 1);
    g.fighters = [p, e]; g.objects = []; g.spawnT = 1e9;
    Object.assign(e, {hp: 9999, frozen: true, x: 18.6, z: 2.4, y: 0, vx: 0, vz: 0, vy: 0, state: 'idle', t: 0, move: null, inv: 0});
    Object.assign(p, {x: 20, z: 2.4, y: 0, vx: 0, vz: 0, vy: 0, state: 'idle', t: 0, move: null, face: 1, inv: 0, buffer: null});
    return {g, p, e};
  };
  const run = (g, secs, inp) => { for (let i = 0; i < secs * 60; i++) C.step(g, 1 / 60, [inp(i)]); };
  let {g, p, e} = setup();
  run(g, 0.5, () => ({}));
  check(p.face === -1, 'standing still with someone behind you, you turn to face them');
  ({g, p, e} = setup()); e.x = 30;
  run(g, 0.5, () => ({}));
  check(p.face === 1, 'somebody off the street (30 m) does not turn you round');
  ({g, p, e} = setup());
  C.step(g, 1 / 60, [{punch: true}]);
  check(p.state === 'attack' && p.face === -1, 'punching with someone behind you turns you onto them');
  ({g, p, e} = setup());
  const near = g.fighters.push({...e, id: 9999, x: 21.3, hits: null, goal: null}) && g.fighters[2];
  C.step(g, 1 / 60, [{punch: true}]);
  check(p.face === 1, 'with someone in front of you too, you keep hitting the one you are facing');
  C.step(g, 1 / 60, [{}]);
  let turned = false;
  for (let i = 0; i < 180 && !turned; i++) { C.step(g, 1 / 60, [{x: -1, punch: i % 6 < 3}]); turned = p.face === -1; }
  check(turned, 'holding the other way while you mash punch turns you round');
  ({g, p, e} = setup()); e.x = 16.8;
  C.step(g, 1 / 60, [{punch: true}]);
  check(p.state === 'attack' && p.face === -1, 'punching with someone a few steps behind you turns you too');
  ({g, p, e} = setup()); e.x = 26;
  run(g, 0.2, () => ({block: true}));
  check(p.state === 'block' && p.face === 1, 'blocking with nobody close keeps your facing');
  run(g, 0.2, () => ({block: true, x: -1}));
  check(p.state === 'block' && p.face === -1, 'you can turn round with your guard up');
}

{ // Continue puts you back where you were
  const g = C.newGame({area: 'ledger', x: 31}), back = (d) => { const h = C.newGame(); C.loadData(h, JSON.parse(JSON.stringify(d))); return h; };
  let h = back(C.saveData(g));
  check(h.area === 'ledger' && !Number.isFinite(C.saveData(g).x) && h.players[0].x < 8, 'a street left in the middle starts over from its beginning (no coin farming by reload)');
  { const q = C.newGame({area: 'ledger', x: 31}); q.progress.ledger = 4; q.money = (q.entryMoney ?? 0) + 37; const r = back(C.saveData(q));
    check(r.money === q.money && r.spawned === 4, 'a boss street keeps what its beaten foes paid, and they stay beaten (4 down, ' + (q.money) + ' kept): cannot be earned twice');
    const sp = C.newGame({area: 'spin', x: 5}); sp.money = (sp.entryMoney ?? 0) + 25; check(!C.AREAS.spin.boss && back(C.saveData(sp)).money === sp.entryMoney, 'a street with no boss starts over, so it keeps only the purse it began with (no farming by reload)'); }
  g.spawned = 99; g.beaten.push(C.AREAS.ledger.boss); h = back(C.saveData(g));
  check(h.area === 'ledger' && Math.abs(h.players[0].x - 31) < 0.1, 'Continue starts on the street you left, where you stood (a cleared street)');
  const old = C.saveData(g); delete old.area; delete old.x;
  check(back(old).area === 'spin', 'a save from before this still opens, on the first street');
  check(back({...C.saveData(g), area: 'nowhere'}).area === 'spin', 'a street that does not exist is not loaded');
  check(back({...C.saveData(g), area: 'pit'}).area === 'spin', 'nor is the versus pit');
  check(back({...C.saveData(g), area: 'tower', beaten: []}).area === 'spin', 'nor a street that is still locked');
  check(back({...C.saveData(g), x: 9999}).players[0].x < C.AREAS.ledger.length, 'and a position off the end of the street is brought back onto it');
}

{ // enemies and bosses: they turn to you before the blow, and a blow only lands where the fist or foot visibly gets to
  const TRY = [['presser', 'cross'], ['presser', 'kick'], ['presser', 'upper'], ['bigcoo', 'cross'], ['bigcoo', 'kick'], ['crumb', 'swing'], ['crumb', 'kick'],
    ['auditor', 'kick'], ['auditor', 'cross'], ['starch', 'cross'], ['baker', 'jab'], ['karate', 'kick'], ['pigeon', 'jab']];
  const arena = (kind, move, gap, side) => {
    const g = C.newGame({area: 'yards'}), p = g.players[0];
    g.spawnT = 0; p.x = 30;
    for (let i = 0; i < 600 && !g.fighters.some((f) => f.team === 1); i++) C.step(g, 1 / 60, [{}]);
    const e = g.fighters.find((f) => f.team === 1);
    g.fighters = [p, e]; g.objects = []; g.spawnT = 1e9; g.lock = null;
    Object.assign(e, {way: undefined, group: false, flank: 0, kind, hp: 1e6, max: 1e6, x: 20, z: 2.4, y: 0, vx: 0, vz: 0, vy: 0, state: 'idle', t: 0, move: null, inv: 0, frozen: false, think: 99, face: -side, goal: {move, patience: 9}, limbs: {armR: 999, armL: 999, legR: 999, legL: 999}});
    Object.assign(p, {x: 20 + side * gap, z: 2.4, y: 0, vx: 0, vz: 0, vy: 0, state: 'idle', t: 0, move: null, face: -side, inv: 0, hp: 1e6, hold: null, buffer: null});
    return {g, p, e};
  };
  const step = (g) => C.step(g, 1 / 60, [{}]);
  const cases = [];
  for (const [kind, move] of TRY) {
    const m = C.MOVES[move], rule = m.reach * C.KINDS[kind].size;
    // 1. you step round them during the wind-up: they have to be facing you when the blow comes
    for (const side of [-1, 1]) {
      const {g, p, e} = arena(kind, move, 0.9, side);
      for (let i = 0; i < 120 && e.state !== 'attack'; i++) step(g);
      p.x = e.x - side * 0.9;   // now behind them
      let faced = null;
      for (let i = 0; i < 90 && e.state === 'attack'; i++) { step(g); if (faced === null && e.t >= m.a) faced = (p.x - e.x) * e.face > 0; }
      cases.push([`${kind} ${move}: stepping round them in the wind-up, they are facing you when it lands (from the ${side < 0 ? 'left' : 'right'})`, faced === true]);
    }
    // 2. out past where the fist or foot gets to, it must not hit
    const far = arena(kind, move, 0.9, 1), seen = C.reachOf(far.e, move);
    if (seen < rule - 0.15) {   // (where the rules and the picture agree there is nothing to hold back)
      for (let i = 0; i < 120 && far.e.state !== 'attack'; i++) step(far.g);
      far.p.x = far.e.x + seen + 0.1;
      const hp0 = far.p.hp;
      for (let i = 0; i < 90 && far.e.state === 'attack'; i++) step(far.g);
      cases.push([`${kind} ${move}: a blow that visibly falls short does not hit (${rule.toFixed(2)} m on paper, ${seen.toFixed(2)} m in the picture)`, far.p.hp === hp0]);
    }
    // 3. and close enough for the fist to touch, it does
    const near = arena(kind, move, 0.9, 1);
    for (let i = 0; i < 120 && near.e.state !== 'attack'; i++) step(near.g);
    near.p.x = near.e.x + 0.8;
    const hp1 = near.p.hp;
    for (let i = 0; i < 90 && near.e.state === 'attack'; i++) step(near.g);
    cases.push([`${kind} ${move}: a blow that reaches them does hit`, near.p.hp < hp1]);
  }
  for (const [what, ok] of cases) check(ok, what);
}

// bodies, reach and getting up (the owner, 12-31: "collisions very buggy", "Mother Iron's collision seems off", "hammered as soon as I got up")
{ const arena = (kind, dx, dz) => { const g = C.newGame({seed: 9}); g.beaten = ['bigcoo']; C.enterArea(g, 'market', 25); g.spawnT = 1e9; g.fighters = g.fighters.filter((f) => f.team !== 1); const p = g.players[0], f = C.spawnForTest(g, kind, 25, 2.2); f.think = 1e9; f.hp = f.max = 1e6; f.face = 1; p.x = 25 + dx; p.z = 2.2 + dz; p.hp = 1e5; return {g, p, f}; };
  const meets = (mv, dx, dz, y = 0) => { const {g, p, f} = arena('crumb', dx, dz); f.state = 'attack'; f.move = mv; f.t = 0; f.hits = []; const h = p.hp; for (let i = 0; i < 120 && f.state === 'attack' && f.move === mv; i++) { p.x = 25 + dx; p.z = 2.2 + dz; p.y = y; p.vy = 0; p.vx = p.vz = 0; p.state = y ? 'jump' : 'idle'; C.step(g, 1 / 60, [{}]); } return p.hp < h; };
  check(meets('swing', 1.5, 0) && !meets('swing', 2.3, 0), 'Mother Iron\'s iron meets him at 1.5 m and not at 2.3 m, where it is not drawn');
  check(!meets('swing', 1.3, 0.6) && !meets('kick', 1.3, 0.6), 'whoever steps 0.6 m out of her lane is not hit');
  check(meets('slam', 2.3, 0) && !meets('slam', 2.9, 0) && !meets('slam', 1.5, 0, 0.6), 'her ground blow counts inside the drawn ring (2.6 m), not outside, and a jump goes over it');
  for (const mv of ['swing', 'kick', 'slam']) check(C.moveOf('crumb', mv).a >= 0.5, `her ${mv} is announced for half a second or more`);
  const {g, p, f} = arena('baker', 1.1, 0); C.damage(g, p, 5, 1, 4, true, f); let hit = 0, stood = 0; for (let i = 0; i < 400; i++) { const h = p.hp; if (i % 3 === 0 && (p.state !== 'down' || p.y <= 0)) C.damage(g, p, 5, 1, 1, false, f); if (p.hp < h) { hit = i; break; } C.step(g, 1 / 60, [{}]); if (p.state === 'idle') stood++; }
  check(hit && stood >= 34 && stood <= 40, `nothing hits him from the ground until 0.6 s after he stands (${(stood / 60).toFixed(2)} s)`);
  const q = arena('baker', 0.05, 0.02); for (let i = 0; i < 60; i++) C.step(q.g, 1 / 60, [{}]); check(Math.hypot((q.p.x - q.f.x) / 0.7, (q.p.z - q.f.z) / 0.6) > 0.95, 'two standing bodies inside each other are apart within a second');
}
console.log(bad ? `\n${bad} of ${n} FAILED` : `\nall ${n} passed`);
process.exit(bad ? 1 : 0);
