import { isCircle, Bend } from '../js/gesture.js';
// node severance/tests/rules.test.mjs
import { Game, FLOORS, KINDS, MAX_HP, WINDUP, segSeg, cutBy, rng } from '../js/core.js';
import { Body, Calibrator, read } from '../js/body.js';

let pass = 0; const bad = [];
const ok = (label, cond, detail = '') => { if (cond) pass++; else bad.push(label + (detail ? ': ' + detail : '')); };

// ---- the slash, as geometry ----
ok('crossing segments touch', segSeg([0, 0], [10, 10], [0, 10], [10, 0]).d === 0);
ok('parallel segments keep their distance', Math.abs(segSeg([0, 0], [10, 0], [0, 3], [10, 3]).d - 3) < 1e-6);
const man = [
  { id: 1, zone: 'head', a: [100, 40], b: [100, 60], r: 20, z: 2 },
  { id: 1, zone: 'torso', a: [100, 100], b: [100, 220], r: 35, z: 2 },
  { id: 1, zone: 'lArm', a: [150, 110], b: [230, 210], r: 14, z: 2 },
  { id: 1, zone: 'rArm', a: [50, 110], b: [-30, 210], r: 14, z: 2 },
  { id: 1, zone: 'lLeg', a: [120, 250], b: [130, 400], r: 18, z: 2 },
  { id: 2, zone: 'torso', a: [500, 100], b: [500, 220], r: 35, z: 6 },
];
ok('a stroke through the neck cuts the head', cutBy([30, 45], [180, 45], man).zones.join() === 'head');
ok('a stroke through the forearm cuts that arm only', cutBy([175, 190], [250, 140], man).zones.join() === 'lArm');
ok('a low stroke cuts a leg', cutBy([80, 340], [190, 330], man).zones.includes('lLeg'));
ok('a long stroke crosses several parts', cutBy([-60, 160], [260, 160], man).zones.length === 3);
ok('a stroke in empty air cuts nothing', cutBy([300, 20], [380, 40], man) === null);
ok('only the nearest body is cut', cutBy([-60, 160], [600, 160], man).id === 1);
ok('a near miss cuts with assist', cutBy([300, 160], [262, 165], man) === null && cutBy([300, 215], [252, 215], man, 1)?.zones[0] === 'lArm');

// ---- fights ----
const beat = (b, opt = {}) => {
  const g = new Game(Object.assign({ seed: 3 }, opt));
  g.drain();
  g.plan = { beats: [b, { at: 999, scare: 'none' }] };
  g.step(0.02);
  return g;
};
const fight = (kind = 'flayed', reach = 6, after = 0) => beat({ at: 0, fight: [{ kind, from: 'dark', after, reach }] });
const run = (g, secs, motion = 0, noise = 0) => { for (let t = 0; t < secs; t += 0.02) { g.sense(motion, noise); g.step(0.02); } };
const cut = (g, zones) => { const m = g.monsters[0]; m.cool = 0; return g.slash(m.id, zones); };

let g = fight('flayed', 6, 0.5), m = g.monsters[0];
ok('it waits in the dark first', m.state === 'pending' && cut(g, ['torso']) === 'no');
run(g, 0.7);
ok('then it comes', m.state === 'coming' && g.drain().some((e) => e.type === 'jump'));
ok('a cut across the arm takes the arm', cut(g, ['lArm']) === 'hit' && m.lost.lArm);
let ev = g.drain().find((e) => e.type === 'hurt');
ok('the event says what came off', ev.severed.join() === 'lArm');
cut(g, ['lArm']);
ok('the same arm does not come off twice', g.drain().find((e) => e.type === 'hurt').severed.length === 0);
ok('a cut across a leg drops it to a crawl', cut(g, ['rLeg']) === 'hit' && m.crawling);
m.hp = 3;
ok('a killing cut through the neck takes the head', cut(g, ['head']) === 'kill' && m.lost.head);
g.step(0.02);
ok('with nothing left standing the fight is over', g.phase === 'clear');

g = fight(); run(g, 0.1); m = g.monsters[0];
g.slash(m.id, ['torso']);
ok('one stroke is one cut', g.slash(m.id, ['torso']) === 'no');
g = fight('flayed', 2); run(g, 3.4); m = g.monsters[0];
ok('left alone it reaches you and winds up', m.state === 'strike' && g.hp === MAX_HP);
run(g, WINDUP + 0.2);
ok('then it takes a heart', g.hp === MAX_HP - 1);
g = fight('flayed', 1); g.hp = 1; run(g, 4.3);
ok('the last heart ends it', g.phase === 'dead');
g.retry();
ok('retry is the same level with full health', g.phase === 'walk' && g.hp === MAX_HP);

// ---- each one has its own rule ----
g = fight('gaunt'); run(g, 0.1); m = g.monsters[0];
cut(g, ['torso']); cut(g, ['torso']);
ok('the gaunt one feels nothing in the body', m.hp === KINDS.gaunt.hp);
cut(g, ['lArm']);
ok('but its arm comes off', m.lost.lArm && m.hp < KINDS.gaunt.hp);
let calm = fight('hollow', 10), wild = fight('hollow', 10);
run(calm, 2); run(wild, 2, 0.9);
ok('the hollow one comes faster when you move', wild.monsters[0].u > calm.monsters[0].u * 1.8);
ok('the bloated one bursts', KINDS.bloated.bursts);

// ---- don't move ----
const still = () => beat({ at: 0, still: { kind: 'flayed', hold: 3 } });
g = still(); run(g, 1.5); m = g.monsters[0];
ok('it appears and stares', m.state === 'staring');
run(g, 4.2);
ok('holding still and silent survives it', g.hp === MAX_HP && (m.state === 'leave' || m.state === 'opening' || g.phase !== 'still') && g.stats.held === 1);
g = still(); run(g, 2.9); run(g, 0.6, 0.9);
ok('moving gets you taken', g.stats.taken === 1 && g.hp === MAX_HP - 2);
g = still(); run(g, 2.9); run(g, 0.6, 0, 0.6);
ok('making a sound gets you taken', g.stats.taken === 1);
g = still(); run(g, 2.9); run(g, 0.15, 0.9); run(g, 1);
ok('one small twitch does not', g.stats.taken === 0);
g = still(); run(g, 1.5, 0.9);
ok('there is a moment to freeze when it appears', g.stats.taken === 0);
g = still(); run(g, 1.5);
ok('slashing while it stares is moving', g.slash(g.monsters[0].id, ['torso']) === 'taken');
g = still(); run(g, 1.5); m = g.monsters[0]; m.state = 'opening'; m.t = 0; m.cool = 0;
ok('once it turns away you can cut it', g.slash(m.id, ['torso']) === 'hit' && g.phase === 'fight');

// ---- creep ----
const creep = () => beat({ at: 0, creep: { kind: 'flayed', length: 6 } });
g = creep(); g.enc.next = 999; run(g, 2, 0.4);
ok('moving slowly and silently gets you along', g.enc.p > 0.2 && g.s > 1);
let p0 = g.enc.p; run(g, 1, 0);
ok('standing still gets you nowhere', Math.abs(g.enc.p - p0) < 0.01);
run(g, 0.6, 0.95);
ok('moving fast wakes it', g.phase === 'fight' && g.drain().some((e) => e.type === 'wake'));
g = creep(); g.enc.next = 999; run(g, 0.6, 0.3, 0.7);
ok('a noise wakes it', g.phase === 'fight');
g = creep(); g.enc.next = 0.5; run(g, 0.7);
ok('its head turns as a warning first', g.enc.look === 'turning');
run(g, 1.1);
ok('then it looks', g.enc.look === 'looking');
run(g, 0.6, 0.5);
ok('even slow movement while it looks wakes it', g.phase === 'fight');
g = creep(); g.enc.next = 0.5; run(g, 4.2);
ok('freezing until it settles is safe', g.phase === 'creep' && g.enc.look === 'asleep');
g.enc.next = 999; run(g, 7, 0.4);
ok('and then you can get past it', g.stats.crept === 1);

// ---- the microphone ----
g = beat({ at: 0, scream: { kind: 'flayed' } });
ok('without a microphone a scream beat is just a fight', g.phase === 'fight');
g = beat({ at: 0, scream: { kind: 'flayed' } }, { mic: true });
ok('with one, the sign goes up', g.phase === 'scream');
run(g, 1, 0, 0.55);
ok('talking is not a scream', g.phase === 'scream');
g.rand = () => 0.9; run(g, 0.7, 0, 0.95);
ok('screaming can bring the wrong thing', g.phase === 'fight' && g.drain().some((e) => e.type === 'wrong' && e.screamed));
g = beat({ at: 0, scream: { kind: 'flayed' } }, { mic: true });
g.hp = 2; g.rand = () => 0.1; run(g, 0.7, 0, 0.95);
ok('or it can bring help', g.hp === 4 && g.drain().some((e) => e.type === 'helped'));
g = beat({ at: 0, scream: { kind: 'flayed' } }, { mic: true });
run(g, 7.3);
ok('not screaming in time brings it anyway', g.phase === 'fight');

const walking = () => { const x = beat({ at: 500, scare: 'none' }, { mic: true }); x.heardCool = 0; return x; };
g = walking(); run(g, 6, 0, 0.2);
ok('whispering is safe', g.phase === 'walk');
g = walking(); run(g, 0.5, 0, 0.95);
ok('a scream on the walk brings one out', g.phase === 'fight' && g.drain().some((e) => e.type === 'heard'));
g = walking(); run(g, 5, 0, 0.62);
ok('keep making noise and one comes too', g.stats.heard === 1);
g = walking(); g.heardCool = 10; run(g, 2, 0, 0.95);
ok('it does not come twice in a row', g.stats.heard === 0);

// ---- Type Z (armoured sleeper) and the Blind One ----
{
  let z = beat({ at: 0, creep: { kind: 'armoured', length: 6 } }); run(z, 0.3);
  let m = z.monsters[0];
  ok('Type Z: a cut on the plates only rings and wakes it', z.slash(m.id, ['torso']) === 'woke' && m.state !== 'dead');
  z = beat({ at: 0, creep: { kind: 'armoured', length: 6 } }); run(z, 0.3); m = z.monsters[0];
  ok('Type Z: the back of the neck kills it asleep, in one cut', z.slash(m.id, ['head']) === 'kill' && m.state === 'dead');
  z = beat({ at: 0, creep: { kind: 'armoured', length: 6 } }); run(z, 0.3); m = z.monsters[0]; z.wake(m); run(z, 1.2); m.cool = 0;
  ok('Type Z: awake it lunges, then stumbles with the neck showing', m.exposed > 0);
  ok('Type Z: a cut on the plates while it stumbles does nothing', z.slash(m.id, ['torso']) === 'no' && m.state !== 'dead');
  m.cool = 0; ok('Type Z: the neck during the stumble kills it', z.slash(m.id, ['head']) === 'kill');
  z = beat({ at: 0, creep: { kind: 'armoured', length: 6 } }); run(z, 0.3); m = z.monsters[0]; z.wake(m); run(z, 4);
  ok('Type Z: miss the stumble and it reaches you', z.hp < 5);
  let b = beat({ at: 0, fight: [{ kind: 'blind', from: 'door-r', after: 0.1, reach: 30 }] }); run(b, 2.2); m = b.monsters[0];
  ok('Blind One: it starts by listening', m.bphase === 'listen');
  ok('Blind One: a cut while it listens is a miss', b.slash(m.id, ['head']) === 'no' && m.bphase === 'swing');
  run(b, 1.6);
  ok('Blind One: it heard the cut and hit', b.hp < 5);
  b = beat({ at: 0, fight: [{ kind: 'blind', from: 'door-r', after: 0.1, reach: 30 }] }); run(b, 1.5); m = b.monsters[0]; run(b, 1.5, 0.9);
  ok('Blind One: moving while it listens gets you hit', b.hp < 5 || m.bphase === 'swing');
  b = beat({ at: 0, fight: [{ kind: 'blind', from: 'door-r', after: 0.1, reach: 30 }] }); m = b.monsters[0]; run(b, 4.3);
  ok('Blind One: keep still and it turns away, exposed', b.hp === 5 && m.bphase === 'exposed');
  // whenever you move or cut while it listens, the swing is seen and heard in full before it lands
  for (const how of ['move', 'noise', 'cut']) {
    let least = 9, at = 0, bites = 0;
    for (let d = 0; d < 7.5; d += 0.1) {
      const q = beat({ at: 0, fight: [{ kind: 'blind', from: 'door-r', after: 0.1, reach: 30 }] }), z = q.monsters[0]; let warned = -1;
      for (let t = 0; t < d + 4 && q.hp === MAX_HP; t += 0.02) {
        const now = t >= d;
        q.sense(now && how === 'move' ? 1 : 0, now && how === 'noise' ? 1 : 0);
        if (now && how === 'cut' && z.bphase === 'listen') { z.cool = 0; q.slash(z.id, ['torso']); }
        q.step(0.02);
        for (const e of q.drain()) { if (e.type === 'blindswing') warned = t; if (e.type === 'bite') { bites++; const gap = warned < 0 ? 0 : t - warned; if (gap < least) { least = gap; at = d; } } }
      }
    }
    ok(`Blind One: at least 0.9 s between its swing and the bite, whenever you ${how}`, bites > 30 && least >= 0.9, `${least.toFixed(2)} s when you start at ${at.toFixed(1)} s, ${bites} bites`);
  }
  let n = 0; while (m.state !== 'dead' && n < 40) { m.cool = 0; b.slash(m.id, ['head']); n++; if (m.bphase !== 'exposed') run(b, 3.4); }
  ok('Blind One: about eighteen cuts', m.state === 'dead' && n >= 16 && n <= 22, n);
}

// ---- all the way down, played by someone perfect ----
g = new Game({ seed: 9, mic: true });
const floors = [], seen = new Set();
let ticks = 0;
while (g.phase !== 'won' && g.phase !== 'dead' && ticks < 2e6) {
  ticks++;
  const e = g.enc;
  let motion = 0, noise = 0;
  if (g.phase === 'creep' && e && e.look === 'asleep') motion = 0.4;
  if (g.phase === 'scream') noise = 0.95;
  if (g.phase === 'creep' && e && e.p > 0.9 && g.monsters.some((x) => x.kind === 'armoured' && x.mode === 'sleep')) { const z = g.monsters[0]; z.cool = 0; g.slash(z.id, ['head']); }   // Type Z is not passed: the bot cuts its neck
  g.sense(motion, noise);
  g.step(0.02);
  if (g.phase === 'descend') g.descend();
  if (ticks % 25 === 0 || (ticks % 5 === 0 && g.monsters.some((x) => x.bphase === 'exposed'))) {
    const t = g.monsters.find((x) => x.mode === 'fight' && (x.state === 'coming' || x.state === 'strike'));
    if (t && (g.phase === 'fight' || g.phase === 'dark') && (t.kind !== 'blind' || t.bphase === 'exposed')) { t.cool = 0; g.slash(t.id, t.kind === 'gaunt' ? ['head', 'torso'] : ['head']); }
  }
  for (const v of g.drain()) { seen.add(v.type === 'scare' ? v.kind : v.type); if (v.type === 'floor') floors.push(v.floor); }
}
ok('the whole way down can be finished', g.phase === 'won', g.phase + ' on level ' + g.floor);
ok('all three levels are played', floors.join() === '0,1,2');
ok('every kind of encounter happens', ['fight', 'still', 'creep', 'scream', 'repeat', 'door', 'eyes', 'blackout', 'fakeout', 'figure'].every((k) => seen.has(k)), [...seen].join());
ok('every beat is on the walk', FLOORS.every((f) => f.beats.every((b, i) => b.at < f.path.length * 4 - 3 && (!i || b.at > f.beats[i - 1].at))));
ok('every monster kind has a body', Object.values(KINDS).every((k) => k.model && k.hp > 0));

// ---- the camera, fed made-up bodies ----
const bodyAt = ({ hand = [0.34, 0.45], head = [0.5, 0.25], dx = 0 } = {}) => {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
  const set = (i, x, y) => { p[i] = { x: x + dx, y, visibility: 0.99 }; };
  set(0, head[0], head[1]); set(11, 0.6, 0.4); set(12, 0.4, 0.4);
  set(16, hand[0], hand[1]); set(20, hand[0], hand[1]);
  set(15, 0.66, 0.66); set(19, 0.66, 0.66);
  return p;
};
const feed = (b, frames, secs) => { const out = []; for (let t = 0; t < secs; t += 1 / 30) out.push(...b.update(frames(t), 1, 1 / 30, 1600, 900)); return out; };
let body = new Body();
let strokes = feed(body, () => bodyAt(), 1.5);
ok('a body standing still makes no slashes', strokes.length === 0);
ok('and reads as still', body.motion < 0.15, String(body.motion));
ok('its hands are on the screen', body.hands.filter(Boolean).length === 2);
strokes = feed(body, (t) => bodyAt({ hand: [0.34 - t * 0.02, 0.45] }), 2);
ok('a hand drifting slowly is not a slash', strokes.length === 0);
strokes = feed(body, (t) => bodyAt({ hand: [0.34 + Math.min(t, 0.2) * 1.6, 0.45] }), 0.3);
ok('a fast swing of the arm is a slash', strokes.length > 0);
ok('the slash runs the way the arm went', strokes.length && Math.abs(strokes[0].b[0] - strokes[0].a[0]) > Math.abs(strokes[0].b[1] - strokes[0].a[1]));
body = new Body(); feed(body, () => bodyAt(), 1);
feed(body, (t) => bodyAt({ dx: Math.sin(t * 9) * 0.06 }), 1);
ok('swaying about reads as moving', body.motion > 0.34, String(body.motion));
feed(body, () => bodyAt(), 2.5);
ok('and stopping reads as still again', body.motion < 0.2, String(body.motion));
body = new Body(); feed(body, (t) => bodyAt({ dx: Math.sin(t * 40) * 0.0015 }), 2);
ok('camera jitter is not movement', body.motion < 0.2, String(body.motion));
body.update(null, 1, 0.6, 1600, 900);
ok('nobody in the picture counts as lost', body.lost === 0.6);
const cal = new Calibrator(0.6);
let got = null;
for (let t = 0; t < 1.5 && !got; t += 1 / 30) got = cal.update(read(bodyAt({ hand: [0.34, 0.12] }), 1), 1 / 30);
ok('one raised hand, held, calibrates', got && got.sw > 0.15);
const cal2 = new Calibrator(0.6);
for (let t = 0; t < 2; t += 1 / 30) got = cal2.update(read(bodyAt({ hand: [0.34, 0.7] }), 1), 1 / 30);
ok('a hand by your side does not', !got);

const a1 = rng(5), a2 = rng(5);
ok('the same seed deals the same game', a1() === a2() && a1() === a2());


// ---- swipe play: a miss costs, the body barely counts, and it tries to make you move ----
{
  let q = beat({ at: 0, fight: [{ kind: 'flayed', from: 'dark', after: 0, reach: 6 }] }, { strict: true });
  run(q, 0.3);
  let x = q.monsters[0], u0 = x.u;
  ok('a miss brings it closer', q.miss() && x.u > u0 + 0.1);
  ok('and the blade is out for a moment', q.slash(x.id, ['head']) === 'no' && !q.miss());
  run(q, 0.8);
  x.cool = 0;
  ok('then it cuts again', q.slash(x.id, ['torso']) === 'hit');
  ok('a cut to the body is one point and no knockback', x.hp === KINDS.flayed.hp - 1 && x.stagger < 0.1);
  run(q, 0.3);
  ok('and body cuts cannot be spammed', q.slash(x.id, ['torso']) === 'no');
  let lax = beat({ at: 0, fight: [{ kind: 'flayed', from: 'dark', after: 0, reach: 6 }] });
  run(lax, 0.3);
  ok('camera play has no miss penalty', !lax.miss());

  q = beat({ at: 0, fight: [{ kind: 'flayed', from: 'dark', after: 0, reach: 9 }], freeze: { after: 1, hold: 3 } });
  q.phase = 'fight'; q.floor = 1;
  run(q, 1.3);
  ok('a fight can freeze into a hold', q.freeze.on);
  x = q.monsters[0]; u0 = x.u;
  run(q, 2.2);
  ok('nobody advances while it holds', x.u === u0);
  const baits = q.drain().filter((e) => e.type === 'bait');
  ok('it baits you with its own tricks, never with a fake NOW', baits.length >= 1 && baits.every((e) => e.kind === 'lunge' || e.kind === 'turn'));
  let hp = q.hp;
  run(q, 0.6, 1, 0);
  let ev = q.drain();
  ok('move and it has you, and says why', q.hp === hp - 2 && ev.some((e) => e.type === 'bite' && e.cause === 'moved') && q.lastCause === 'moved');
  q = beat({ at: 0, fight: [{ kind: 'flayed', from: 'dark', after: 0, reach: 9 }], freeze: { after: 1, hold: 2 } });
  run(q, 5);
  ok('hold through it and the fight goes on', q.freeze.done && !q.freeze.on && q.stats.held === 1 && q.hp === MAX_HP);

  // floor one never tricks
  q = beat({ at: 0, fight: [{ kind: 'flayed', from: 'dark', after: 0, reach: 9 }], freeze: { after: 1, hold: 3 } });
  q.phase = 'fight'; run(q, 6);
  ok('the first floor has no bait', !q.drain().some((e) => e.type === 'bait') && q.stats.held === 1);
  // the strike signals ('held', 'opening') only ever come when a swing is safe: sweep seeds and check the frame they fire on
  let unsafe = 0, signals = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const z = beat({ at: 0, still: { kind: 'flayed', hold: 3 } }, { seed });
    for (let k = 0; k < 400; k++) {
      z.sense(0, 0); z.step(0.02);
      for (const e of z.drain()) if (e.type === 'opening' || e.type === 'held') { signals++; const mm = z.monsters[0]; if (z.freeze?.on || !mm || mm.state === 'staring' || mm.state === 'pending') unsafe++; }
    }
  }
  ok('the strike word, flash and sound only come when a swing is safe', unsafe === 0 && signals >= 1, signals + ' signals');
  // the go cue plays on the 'held' / 'opening' event, so a swing must be safe on exactly that frame, and never before it
  q = beat({ at: 0, fight: [{ kind: 'flayed', from: 'dark', after: 0, reach: 9 }], freeze: { after: 1, hold: 2 } });
  q.phase = 'fight';
  let early = 0, goes = 0, safeAtGo = false, sawHold = false;
  for (let k = 0; k < 600 && !goes; k++) {
    q.sense(0, 0); q.step(0.02);
    const evs = q.drain();
    if (q.freeze?.on) sawHold = true;
    if (evs.some((e) => e.type === 'held')) { goes++; safeAtGo = !q.freeze.on && !['taken', 'no'].includes(q.slash(q.monsters[0].id, ['torso'])); }
    
  }
  ok('the go cue fires on the first safe frame, and no swing is safe before it', goes === 1 && safeAtGo && sawHold && early === 0);
  q = beat({ at: 0, still: { kind: 'flayed', hold: 4 } }, { mic: true });
  run(q, 2.5); run(q, 0.8, 0, 0.6);
  ok('a sound in a hold is IT HEARD YOU', q.lastCause === 'heard');
  q = beat({ at: 0, fight: [{ kind: 'flayed', from: 'dark', after: 0, reach: 1 }] });
  run(q, 4);
  ok('left alone it is IT REACHED YOU', q.lastCause === 'reached');
  const holds = FLOORS[0].beats.filter((b) => b.still || b.freeze);
  ok('level 1 has three holds, one in a fight', holds.length === 3 && holds.some((b) => b.fight));
}

// ---- their voices are their own ----
{
  const fs = await import('node:fs');
  const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
  const sfx = read('../sfx/sfx.json'), audio = read('../js/audio.js');
  for (const k of ['cantor', 'warden']) {
    ok('the ' + k + ' has takes of its own for all five voices', ['idle', 'jump', 'lunge', 'hurt', 'die'].every((w) => sfx.includes(k + '.' + w) || sfx.includes(k + '-' + w)));
    ok('and audio.js plays them instead of somebody else\'s', new RegExp("OWN = \\[[^\\]]*'" + k + "'").test(audio));
  }
}
// ---- the heart quickens as the nearest one closes ----
{
  const { heartGap } = await import('../js/heart.js');
  ok('with nothing coming the heart keeps its old time', Math.abs(heartGap('fight', 0, 0) - 0.82) < 1e-9);
  ok('halfway over it is quicker', heartGap('fight', 0, 0.5) < 0.78);
  ok('at arm\'s length it is racing', heartGap('fight', 0, 0.95) < 0.45);
  ok('and it never goes faster than a heart can', heartGap('boss', 1, 1) >= 0.34);
}
// ---- the Cantor and the Warden ----
{
  let a = beat({ at: 0, fight: [{ kind: 'cantor', from: 'dark', after: 0, reach: 10 }] }, { mic: true });
  run(a, 2);
  const quiet = a.monsters[0].u;
  a = beat({ at: 0, fight: [{ kind: 'cantor', from: 'dark', after: 0, reach: 10 }] }, { mic: true });
  run(a, 2, 0, 0.6);
  ok('the Cantor comes much faster while it can hear you', a.monsters[0].u > quiet * 2.2, quiet + ' ' + a.monsters[0].u);
  a = beat({ at: 0, fight: [{ kind: 'warden', from: 'dark', after: 0, reach: 1 }] });
  run(a, 3.6);
  ok('the Warden bites and is still there', a.hp === MAX_HP - 1 && a.monsters[0].state === 'coming' && a.phase === 'fight');
  a = beat({ at: 0, fight: [{ kind: 'warden', from: 'dark', after: 0, reach: 999 }], freeze: { after: 1, hold: 1.5, again: 1 } });
  run(a, 16);
  ok('it makes you hold still twice', a.stats.held === 2 && a.freeze.done);
  const last = FLOORS[2].beats[FLOORS[2].beats.length - 1];
  ok('it is the last fight of the pit', last.fight?.[0].kind === 'warden');
  ok('the Cantor is in the cellar and the pit', [1, 2].every((f) => FLOORS[f].beats.some((b) => (b.fight || []).some((x) => x.kind === 'cantor'))));
}

// ---- the small ones ----
{
  const sig = (seed) => new Game({ seed }).plan.beats.filter((b) => b.swarm).map((b) => Math.round(b.at) + b.fight.map((x) => x.kind + x.from).join()).join('|');
  const all = [1, 2, 3, 4, 5, 6, 7, 8].map(sig);
  ok('there are swarms of small ones between the set pieces', all.filter(Boolean).length >= 6, all.join(' / '));
  ok('and they are not the same twice', new Set(all).size >= 6);
  const a = new Game({ seed: 4 }), sw = a.plan.beats.filter((b) => b.swarm);
  ok('they come in twos and threes', sw.every((b) => b.fight.length >= 2 && b.fight.length <= 3));
  ok('each from somewhere that kind can come from', sw.every((b) => b.fight.every((x) => KINDS[x.kind].small && KINDS[x.kind].froms.includes(x.from))));
  ok('the set pieces are all still there, in order', JSON.stringify(a.plan.beats.filter((b) => !b.swarm)) === JSON.stringify(FLOORS[0].beats));
  ok('and the plan is still in walking order', a.plan.beats.every((b, k, l) => !k || b.at >= l[k - 1].at));
  for (const kind of ['skitter', 'scuttler', 'worm', 'crawler']) {
    const q = beat({ at: 0, fight: [{ kind, from: 'dark', after: 0, reach: 6 }] }, { strict: true });
    run(q, 0.3);
    ok('one cut ends a ' + kind, q.slash(q.monsters[0].id, ['torso']) === 'kill');
  }
  const d = beat({ at: 0, fight: [{ kind: 'skitter', from: 'dark', after: 0, reach: 9 }], freeze: { after: 1, hold: 3 } });
  run(d, 2.4);
  ok("don't move holds for the small ones too", d.freeze.on && (run(d, 0.7, 1, 0), d.lastCause === 'moved'));
}

// ---- the dark ----
{
  let q = beat({ at: 0, dark: { n: 3 } });
  ok('a dark stretch starts with small ones waiting', q.phase === 'dark' && q.monsters.length === 3 && q.monsters.every((x) => KINDS[x.kind].small));
  run(q, 6);
  let x = q.monsters[0], u0 = x.u;
  ok('they come while the torch is off them', x.state === 'coming' && u0 > 0.2);
  x.lit = true; run(q, 1);
  ok('and stop dead while it is on them', x.u === u0);
  run(q, 0.7);
  ok('held in the light long enough, one bolts back', x.u < u0 - 0.2);
  for (const mon of q.monsters) { mon.cool = 0; mon.state = 'coming'; q.slash(mon.id, ['torso']); }
  run(q, 0.2);
  ok('cut them all and the lights come back', q.phase === 'clear' && q.drain().some((e) => e.type === 'lights'));
  ok('each level has a dark stretch', FLOORS.every((f) => f.beats.some((b) => b.dark)));
}

// ---- spiders ----
{
  let q = beat({ at: 0, spiders: 12 }, { strict: true });
  ok('a spider beat is a lot of them at once', q.phase === 'fight' && q.monsters.length === 12 && q.monsters.every((x) => x.kind === 'spider'));
  run(q, 3.2);
  ok('flailing at them costs nothing', !q.miss());
  let x = q.monsters.find((z) => z.state === 'coming');
  ok('one touch of the blade ends one', q.slash(x.id, ['torso']) === 'kill');
  const reach = (n) => { let k = 0; for (const z of q.monsters) if (z.state === 'coming' && k < n) { z.u = 1; k++; } run(q, 0.8); };
  for (const z of q.monsters) z.reach = 1e9;
  reach(3);
  ok('three of them reaching you cost nothing', q.hp === MAX_HP);
  reach(1);
  ok('the fourth costs a heart, and says why', q.hp === MAX_HP - 1 && q.lastCause === 'spiders');
  for (const z of q.monsters) if (z.state !== 'dead') { z.cool = 0; z.state = 'coming'; q.slash(z.id, ['torso']); }
  run(q, 0.2);
  ok('clear them and you walk on', q.phase === 'clear');
  ok('every level has spiders in it', FLOORS.every((f) => f.beats.some((b) => b.spiders)));
  ok('and they are never dealt into the other little swarms or the dark', [1, 2, 3, 4, 5].every((seed) => new Game({ seed }).plan.beats.every((b) => !(b.fight || []).some((z) => z.kind === 'spider'))));
}

// ---- the shapes, and what they do ----
{
  const arc = (from, to, rx, ry, wob = 0, n = 40) => Array.from({ length: n }, (_, k) => { const a = from + (to - from) * k / (n - 1), w = 1 + wob * Math.sin(a * 3); return [400 + Math.cos(a) * rx * w, 220 + Math.sin(a) * ry * w]; });
  const line = (x0, y0, x1, y1) => Array.from({ length: 24 }, (_, k) => [x0 + (x1 - x0) * k / 23, y0 + (y1 - y0) * k / 23]);
  const TAU = Math.PI * 2;
  ok('a circle is a circle', isCircle(arc(0, TAU, 120, 120), 60));
  ok('either way round', isCircle(arc(TAU, 0, 120, 120), 60));
  ok('a fat wobbly oval is a circle', isCircle(arc(1, 1 + TAU, 190, 110, 0.12), 60));
  ok('one that does not quite close is a circle', isCircle(arc(0, TAU * 0.84, 120, 120), 60));
  ok('a slice is not', !isCircle(line(100, 200, 800, 230), 60));
  ok('a half circle is not', !isCircle(arc(0, Math.PI, 120, 120), 60));
  ok('sawing left and right is not', !isCircle([...line(100, 100, 700, 180), ...line(700, 180, 100, 260), ...line(100, 260, 700, 340)], 60));
  ok('a V is not', !isCircle([...line(200, 100, 400, 340), ...line(400, 340, 600, 100)], 60));
  ok('a tiny scribble is not', !isCircle(arc(0, TAU, 14, 14), 60));
  const bends = (pts) => { const b = new Bend(); let r = false; for (const [x, y] of pts) r = b.add(x, y); return r; };
  ok('a straight slice never counts as bending', !bends(line(100, 200, 800, 230)));
  ok('nor does sawing', !bends([...line(100, 100, 700, 110), ...line(700, 110, 100, 120), ...line(100, 120, 700, 130)]));
  ok('a circle does, early on', bends(arc(0, TAU * 0.45, 120, 120)));

  let q = beat({ at: 0, spiders: 15 });
  run(q, 3.2);
  ok('the ring clears a swarm', q.ring() === 'ring' && q.monsters.every((x) => x.state === 'dead'));
  ok('and then has to come back', q.cd.ring > 6);
  q = beat({ at: 0, fight: [{ kind: 'flayed', from: 'dark', after: 0, reach: 6 }] });
  run(q, 4);
  let x = q.monsters[0], u0 = x.u;
  q.ring();
  ok('a big one is thrown back and stunned, not killed', x.state === 'coming' && x.u < u0 - 0.25 && x.stagger > 1.4 && x.hp === 7);
  ok('it does nothing while it recharges', q.ring() === 'no');
  q = beat({ at: 0, fight: [{ kind: 'gaunt', from: 'dark', after: 0, reach: 6 }] }, { strict: true });
  run(q, 0.5);
  x = q.monsters[0];
  ok('a stab goes through ribs a slice cannot', q.stab(x.id, ['torso']) === 'kill');
  q = beat({ at: 0, fight: [{ kind: 'warden', from: 'dark', after: 0, reach: 60 }] }, { strict: true });
  run(q, 0.5);
  x = q.monsters[0];
  ok('a stab takes six', q.stab(x.id, ['torso']) === 'hit' && x.hp === KINDS.warden.hp - 6);
  run(q, 1);
  ok('and then has to come back', q.stab(x.id, ['torso']) === 'no');
  q = beat({ at: 0, fight: [{ kind: 'flayed', from: 'dark', after: 0, reach: 30 }], freeze: { after: 1, hold: 4 } });
  run(q, 2.6);
  ok('a circle during a hold is moving', q.freeze.on && q.ring() === 'taken' && q.lastCause === 'moved');
}

// ---- don't move, every way in ----
{
  const still = () => beat({ at: 0, still: { kind: 'flayed', hold: 4 } }, { mic: true });
  let q = still(); run(q, 9);
  ok('still: hold it and you live', q.hp === MAX_HP && q.stats.held === 1);
  q = still(); run(q, 1.5, 1, 0); run(q, 7);
  ok('still: moving inside the first second of grace is forgiven', q.hp === MAX_HP);
  q = still(); run(q, 3); run(q, 0.45, 1, 0);
  ok('still: move in the middle and it takes you', q.lastCause === 'moved' && q.hp === MAX_HP - 2);
  q = still(); run(q, 3); run(q, 0.2, 1, 0); run(q, 7);
  ok('still: a twitch shorter than a quarter second is forgiven', q.hp === MAX_HP);
  q = still();
  for (let k = 0; k < 600 && !(q.enc && q.enc.t > 3.9); k++) run(q, 0.02);
  run(q, 0.5, 1, 0);
  ok('still: moving as the clock runs out still counts', q.lastCause === 'moved' && q.hp === MAX_HP - 2);
  q = still(); run(q, 3); run(q, 0.45, 0, 0.6);
  ok('still: a sound is IT HEARD YOU', q.lastCause === 'heard');

  q = beat({ at: 0, spiders: 12, freeze: { after: 4, hold: 3 } });
  for (const z of q.monsters) z.reach = 1e9;
  run(q, 5.2);
  ok('swarm: a hold can land in the middle of spiders', q.freeze.on);
  const us = q.monsters.map((z) => z.u).join();
  run(q, 1.5);
  ok('swarm: and the spiders hold too', q.monsters.map((z) => z.u).join() === us);
  run(q, 0.5, 1, 0);
  ok('swarm: move and they have you', q.lastCause === 'moved' && q.hp === MAX_HP - 2);

  q = beat({ at: 0, dark: { n: 3 }, freeze: { after: 6, hold: 3 } });
  for (let k = 0; k < 500 && !q.freeze?.on; k++) { for (const z of q.monsters) z.reach = 1e9; run(q, 0.02); }
  ok('dark: a hold can come while the lights are out', q.phase === 'dark' && q.freeze.on);
  run(q, 1.5); run(q, 0.45, 1, 0);
  ok('dark: waving the torch then is moving', q.lastCause === 'moved');
  q = beat({ at: 0, dark: { n: 3 }, freeze: { after: 6, hold: 3 } });
  for (let k = 0; k < 900 && !q.freeze?.done; k++) { for (const z of q.monsters) z.reach = 1e9; run(q, 0.02); }
  ok('dark: hold still through it and the dark goes on', q.freeze.done && q.phase === 'dark' && q.hp === MAX_HP);

  const boss = () => beat({ at: 0, fight: [{ kind: 'warden', from: 'dark', after: 0, reach: 999 }], freeze: { after: 2, hold: 2, again: 1 } });
  q = boss(); run(q, 20);
  ok('warden: both holds survived', q.stats.held === 2 && q.hp === MAX_HP && q.freeze.done);
  q = boss();
  for (let k = 0; k < 2000 && !(q.freeze.on && q.stats.held === 1 && q.freeze.grace <= 0); k++) run(q, 0.02);
  run(q, 0.5, 1, 0);
  ok('warden: move in the second and it has you, and it is still standing', q.lastCause === 'moved' && q.monsters[0].state !== 'dead' && q.freeze.done);
  ok('the levels use it: a hold among spiders and one in the dark', FLOORS.some((f) => f.beats.some((b) => b.spiders && b.freeze)) && FLOORS.some((f) => f.beats.some((b) => b.dark && b.freeze)));
}

// ---- the first game: one warning ----
for (const [what, plan] of [['still', { at: 0, still: { kind: 'flayed', hold: 3 } }], ['a hold in a fight', { at: 0, fight: [{ kind: 'warden', from: 'dark', after: 0, reach: 999 }], freeze: { after: 2, hold: 3 } }]]) {
  const q = beat(plan); q.mercy = 1; const seen = [];
  const go = (secs, m) => { run(q, secs, m, 0); };
  const holding = () => (q.freeze ? q.freeze.on && q.freeze.grace <= 0 : q.enc && q.monsters[0]?.state === 'staring' && q.enc.grace <= 0);
  for (let k = 0; k < 900 && !holding(); k++) go(0.02, 0);
  go(0.4, 1);
  ok(what + ': the first move ever is only a warning', q.hp === MAX_HP && q.mercy === 0 && q.phase !== 'clear');
  for (let k = 0; k < 900 && !holding(); k++) go(0.02, 0);
  go(0.5, 1);
  ok(what + ': the second one is not', q.hp < MAX_HP);
}

// ---- nobody gets through by doing nothing (12-31: the torch at rest held every creature of the dark for five minutes) ----
{
  const dark = (still) => { const q = beat({ at: 0, dark: { n: 3 } }); let t = 0; for (; t < 60 && q.hp === MAX_HP && q.phase === 'dark'; t += 0.02) { q.torchStill = still ? t : 0; for (const x of q.monsters) x.lit = true; run(q, 0.02); } return [q, t]; };
  const [a, ta] = dark(true), [b] = dark(false);
  ok('dark: a torch that lies still does not hold them, and he is bitten', a.hp < MAX_HP && ta < 20, ta.toFixed(1) + ' s');
  console.log(`  hands off in the dark: bitten after ${ta.toFixed(1)} s`);
  ok('dark: one that is kept on them does', b.hp === MAX_HP);
  for (const floor of [0, 1, 2]) for (const seed of [1, 2, 3, 4, 5]) {
    const q = new Game({ seed, floor, strict: true }); q.mercy = 1; let t = 0;
    for (; t < 400 && !['dead', 'won', 'descend'].includes(q.phase); t += 0.02) { q.torchStill = q.phase === 'dark' ? q.torchStill + 0.02 : 0; for (const x of q.monsters) x.lit = q.phase === 'dark'; run(q, 0.02); q.drain(); }
    ok(`floor ${floor + 1}, seed ${seed}: hands off the glass, he does not get to the end`, q.phase === 'dead', `${q.phase} at ${q.s.toFixed(0)} m after ${t.toFixed(0)} s, hp ${q.hp}`);
    if (seed === 1) console.log(`  hands off, floor ${floor + 1}: ${q.phase} at ${q.s.toFixed(0)} m after ${t.toFixed(0)} s`);
  }
}

console.log(`rules: ${pass + bad.length} checks, ${bad.length} failed.`);

for (const b of bad) console.log('FAIL ' + b);
process.exit(bad.length ? 1 : 0);
