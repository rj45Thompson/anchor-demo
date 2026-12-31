import {SHIP, FELL, REST, DEAD, TAKEN, BEATS} from './js/mission.js';
import {journey, GROUND} from './js/journey.js';
import {newMini, leverMove, stepMini, workJam, workEasy, EASY, dirFrom, PATH, CLUTCH} from './js/jam.js';
import {guardGun, GREEN, WARM, otherGun} from './js/rules.js';
import {RAID, saveRaid, takeUp, drawnSize, SPAN, SIDEWAYS, clearJam} from './js/rules.js';
// D-Day's rules, no browser:  node dday/dday.test.mjs
import {stageOf, BURST, ENG_AT, restartEngine, newSender, stepSender, canReach, SEND, FIRED_GAP, LOSSES, SQUAD, SHOT_TIME, SHOT_HIT, strikeFriend, bombersLost, poseSquad, stepLull, LULL, skipTo, engineFires, FLAK, FALL_TIME, LOST_TIME, newCrew, stepCrew, instruments, mmss, TARGET_AT, newBattle, stepBattle, strike, clockOf, WAVES, ENEMY, STATIONS, ORDER, GUN, D2R, clampAim, slew, dirOf, newGun, stepGun, formation, escorts, wrap} from './js/rules.js';

let bad = 0;
const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

check(ORDER.join() === 'ball,top,tail', 'three positions: ball, top, tail');
check(near(dirOf(0, 0)[2], -1) && near(dirOf(Math.PI / 2, 0)[0], 1) && near(dirOf(0, Math.PI / 2)[1], 1), 'az 0 is the nose, +90 starboard, el 90 straight up');
check(near(clampAim(STATIONS.ball, 0, 1).el, 4 * D2R), 'the ball cannot look up into its own fuselage');
check(near(clampAim(STATIONS.top, 0, -1).el, -3 * D2R), 'the top turret cannot look down into its own roof');
for (const az of [-3, -1, 0, 1, 3]) check(near(clampAim(STATIONS.ball, az, -0.5).az, az), `the ball turns all the way round (${az})`);
check(near(Math.abs(wrap(clampAim(STATIONS.tail, 0.2, 0).az)), 118 * D2R), 'the tail guns stop at the edge of their cone');
check(near(Math.abs(clampAim(STATIONS.tail, Math.PI, 0).az), Math.PI), 'the tail guns point straight back');
for (const id of ORDER) { const [az, el] = STATIONS[id].home, c = clampAim(STATIONS[id], az, el); check(near(wrap(c.az - az), 0) && near(c.el, el), `${id}: its home aim is reachable`); }

let a = {az: 0, el: 0};
let b = slew(a, {az: 3, el: 0}, 2, 0.05);
check(b.az > 0 && b.az <= 0.1 + 1e-9, 'the motor limits how fast the mount turns');
check(slew({az: 3.1, el: 0}, {az: -3.1, el: 0}, 2, 0.01).az > 3.1, 'it turns the short way across dead astern');
for (let i = 0; i < 400; i++) a = slew(a, {az: 1.2, el: 0.4}, 2, 1 / 60);
check(near(a.az, 1.2, 1e-3) && near(a.el, 0.4, 1e-3), 'it arrives on the wanted aim');

for (const fps of [30, 60, 144]) {
  const g = newGun(1000);
  let t = 0;
  while (!g.locked && t < 30) { stepGun(g, true, 1 / fps); t += 1 / fps; }
  check(g.locked && t > 6 && t < 8, `${fps} fps: a held trigger overheats in about 7 s (${t.toFixed(1)})`);
  check(stepGun(g, true, 1 / fps) === 0, `${fps} fps: hot barrels do not fire`);
  for (t = 0; t < 40; t += 1 / fps) stepGun(g, false, 1 / fps);
  check(g.locked && g.heat === 0 && stepGun(g, true, 1 / fps) === 0, `${fps} fps: it is jammed: stone cold, it still does not fire`);
  clearJam(g);
  let n = 0;
  for (t = 0; t < 1; t += 1 / fps) n += stepGun(g, true, 1 / fps);
  check(!g.locked && n > 5, `${fps} fps: cleared, it fires again`);
}
{
  const hot = {...newGun(100), heat: 1, locked: true}; clearJam(hot);
  check(hot.heat === GUN.clearHeat && !hot.jam && !hot.called, 'a gun cleared hot keeps some of its heat');
}

// ---- clearing a jam: clutch, lever, gate, clutch
{
  const hold = (m, held, secs) => { const out = []; for (let t = 0; t < secs; t += 1 / 60) { const r = stepMini(m, held, 1 / 60); if (r) out.push(r); } return out; };
  let m = newMini();
  check(leverMove(m, 'down') === 'grind' && m.step === 0, 'the lever with the clutch up grinds');
  hold(m, true, 0.1);
  hold(m, false, 1);
  check(hold(m, true, 0.5).includes('floor') && m.pedal === 1, 'holding the clutch puts it on the floor');
  check(leverMove(m, 'right') === 'block' && m.step === 0, 'the gate does not let the lever across while it is in gear');
  check(leverMove(m, 'down') === 'notch' && m.step === 1, 'down: out of gear');
  check(leverMove(m, 'right') === 'busy' && m.step === 1, 'the lever takes a moment to travel');
  hold(m, true, CLUTCH.throw + 0.05);
  check(leverMove(m, 'right') === 'notch' && m.step === 2, 'right: across the gate');
  hold(m, false, 0.6);
  check(leverMove(m, 'down') === 'grind' && m.step === 1, 'letting the clutch up and pushing on grinds, and costs a step');
  hold(m, true, 0.6);
  check(leverMove(m, 'right') === 'notch', 'clutch in again, across again');
  hold(m, true, 0.3);
  check(leverMove(m, 'down') === 'notch' && m.step === PATH.length, 'down: into clear');
  check(!hold(m, true, 2).includes('clear'), 'nothing is clear until the clutch comes out');
  check(hold(m, false, 0.5).includes('clear'), 'clutch out: clear');
  m = newMini();
  check(!hold(m, false, 3).length, 'pumping nothing clears nothing');
  // a competent pair of hands: a third of a second to see and do each thing
  const sounds = [], snd = {jam: (k) => sounds.push(k)}, jg = {...newGun(500), heat: 1, locked: true};
  let t = 0, next = 0.6, i = 0, done = false;
  while (!done && t < 10) {
    let dir = null;
    if (t >= next && i < PATH.length && jg.jam?.pedal >= CLUTCH.in) { dir = PATH[i++].dir; next = t + 0.45; }
    done = workJam(jg, i < PATH.length || t < next, dir, 1 / 60, snd);
    t += 1 / 60;
  }
  check(done && !jg.locked && t > 1.5 && t < 3, `a competent gunner clears it in two to three seconds (${t.toFixed(1)})`);
  check(['clutch', 'out', 'gate', 'in', 'clack'].every((k) => sounds.includes(k)), 'and it sounds like a gearbox, ending in the clack');
  check(dirFrom(3, 80, 55) === 'down' && dirFrom(70, -20, 55) === 'right' && dirFrom(20, 20, 55) === null, 'a drag becomes a lever move once it has gone far enough one way');
}

{ // an empty gun points at another
  const g = () => ({top: newGun(0), ball: newGun(500), tail: newGun(400)}), low = {state: 'run', p: [0, -300, -300]}, back = {state: 'run', p: [0, 120, 500]};
  check(otherGun('top', g(), [low]) === 'ball' && otherGun('top', g(), [back]) === 'tail', 'an empty gun points at the one that reaches the fighters');
  const e = g(); e.ball.ammo = 0; check(otherGun('top', e, [low]) === 'tail', 'never at an empty one'); e.tail.locked = true; check(otherGun('top', e, [low]) === null, 'and at none when none can shoot');
}
{ // the guard raid's jam: nine seconds of holding, never by bursts, never in the first 40 seconds, and 0.8 s to clear
  const quiet = {jam() {}}, dt = 1 / 60, till = (at) => { const g = newGun(9999); let t = 0; while (!g.locked && t < 60) { stepGun(g, true, dt, guardGun(at + t)); t += dt; } return t; };
  const s = till(100); check(s > 8 && s < 10, `guard raid: holding the trigger jams after 8 to 10 s (${s.toFixed(1)})`);
  check(GREEN - 0.1 < till(0) && till(0) > GREEN, 'and never in the first 40 s');
  const g = newGun(9999); let most = 0; for (let t = 0; t < 120; t += dt) { stepGun(g, t % 3 < 2, dt, guardGun(100)); most = Math.max(most, g.heat); }
  check(!g.locked && most < WARM, 'bursts of two seconds with one between never even make her hot');
  const jam = () => Object.assign(newGun(100), {heat: 1, locked: true}), clear = (clutch, fire) => { const g = jam(); let t = 0, by = null; while (!by && t < 20) { by = workEasy(g, clutch(t), fire(t), dt, quiet); t += dt; } return [by, t, g]; };
  const [a, ta] = clear(() => true, () => false); check(a === 'you' && Math.abs(ta - 0.8) < 0.05, 'the clutch held clears it in 0.8 s');
  const [b, tb] = clear(() => false, (t) => t < 0.3 || t > 0.6); check(b === 'you' && Math.abs(tb - 1.4) < 0.05, 'so does FIRE let go and pressed again');
  const [c, tc, gc] = clear(() => false, () => true); check(c === 'crew' && Math.abs(tc - EASY.crew) < 0.05 && !gc.locked && gc.heat <= EASY.left, 'who never lets go gets the gun back from the crew');
}
let g = newGun(10), n = 0;
for (let i = 0; i < 300; i++) n += stepGun(g, true, 1 / 60);
check(n === 5 && g.ammo === 0, 'ten rounds are five pairs, then the mount is empty');
g = newGun(1000);
for (let i = 0; i < 120; i++) stepGun(g, false, 1 / 60);
check(g.ammo === 1000 && g.heat === 0, 'no trigger, no rounds, no heat');

const F = formation(), E = escorts(), kinds = new Set([...F, ...E].map((x) => x.kind));
for (const k of ['b17', 'b24', 'p51', 'p47', 'p38', 'spitfire']) check(kinds.has(k), `the sky has a ${k}`);
check(F.every((f) => Math.hypot(f.x, f.y, f.z) > 40), 'no bomber in the box sits on top of ours');
check(F.every((f, i) => F.every((o, j) => i === j || Math.hypot(f.x - o.x, f.y - o.y, f.z - o.z) > 36)), 'no two bombers share airspace');
check(GUN.rate > 0 && GUN.speed > 500, 'the guns are set');

// ---- the fighters
let B = newBattle();
let ev = [];
for (let t = 0; t < WAVES[0].t - 0.5; t += 1 / 60) ev.push(...stepBattle(B, 1 / 60));
check(WAVES[0].t <= 6 && !B.enemies.length && !ev.length, 'the first bandits come within six seconds, not before their time');
for (let t = 0; t < 1; t += 1 / 60) ev.push(...stepBattle(B, 1 / 60));
check(B.enemies.length === WAVES[0].n && ev[0]?.type === 'wave', 'the first wave arrives with its call');
check(B.enemies.every((e) => Math.hypot(...e.p) > 600 && e.p[2] < 0 && e.p[1] > 0), 'it comes from twelve o\'clock high, and near enough to shoot at within seconds');
let fired = false, passed = false;
for (let t = 0; t < 30; t += 1 / 60) { for (const e of stepBattle(B, 1 / 60)) if (e.type === 'pass') passed = true; fired ||= B.enemies.some((e) => e.firing); }
check(fired && B.damage > 0, 'they open fire on the way in and the ship takes damage');
check(passed, 'they break off past the ship');
check(B.damage < 60, `one wave left alone does not finish the ship (${B.damage.toFixed(0)})`);

B = newBattle(); B.t = WAVES[0].t - 0.001; stepBattle(B, 0.01);
let e0 = B.enemies[0]; e0.p = [0, 0, -500];
for (const o of B.enemies.slice(1)) o.p = [9000, 9000, 9000];
check(strike(B, [0, 40, -490], [0, 40, -510]) === null, 'a round that passes wide is a miss');
check(strike(B, [0, 0, -450], [0, 0, -550])?.id === e0.id, 'a round that crosses him in one frame is a hit');
{ // the bug hunter's case: rounds went through the drawn wing with no hit, because the hit zone stayed 8 m while a phone draws far fighters many times their size. Drawn and hit are one size now
  for (const [small, held] of [[false, 1], [true, 1], [true, SIDEWAYS]]) {
    const size = (d) => drawnSize(d, small, held), who = small ? (held > 1 ? 'phone sideways' : 'phone') : 'PC', bad = [];
    for (const d of [200, 400, 720, 1000, 1500, 1900]) {
      const half = SPAN / 2 * size(d), T = newBattle(); T.t = WAVES[0].t - 0.001; stepBattle(T, 0.01); T.enemies.length = 1; const e = T.enemies[0], at = (x) => { e.p = [0, 0, -d]; return strike(T, [x, 0, -d + 50], [x, 0, -d - 50], size) !== null; };
      if (!at(0.78 * half) || at(Math.max(8, half) + 0.1)) bad.push(d);
    }
    check(!bad.length, `${who}: a round through the drawn wing hits, one clear of it misses, at 200 to 1900 m (wrong at: ${bad.join(', ') || 'none'})`);
    let was = 0, narrower = 0, jump = 0;
    for (let d = 1900; d >= 100; d--) { const w = size(d) / d; if (was && w < was * 0.9999) narrower++; if (was) jump = Math.max(jump, w / was); was = w; }
    check(!narrower && jump < 1.012, `${who}: closing from 1900 m he never shrinks or jumps on the screen (${narrower} steps narrower, largest step ${((jump - 1) * 100).toFixed(2)} %)`);
  }
  { const px = (d, held, W, H, fov) => SPAN * drawnSize(d, true, held) / d * H / 2 / Math.tan(fov / 2 * D2R), up = 2 * Math.atan(Math.tan(22 * D2R) * 844 / 390) / D2R, w = [350, 490, 800, 1200, 1800].map((d) => px(d, SIDEWAYS, 844, 390, 54) / px(d, 1, 390, 844, up));
    check(w.every((x) => Math.abs(x - 1) < 0.02), `phone: a far fighter is as wide on the screen sideways as upright (490 m: ${px(490, SIDEWAYS, 844, 390, 54).toFixed(0)} and ${px(490, 1, 390, 844, up).toFixed(0)} pixels)`); }
  check(drawnSize(250, false) === 1 && drawnSize(500, false) === 2, 'PC: real size at 250 m, twice at 500 m');
}
{ // shooting matters: an attack shot down is patched up after, one left alone is not, and it comes back more than once
  const T = newBattle(); T.t = WAVES[0].t - 0.001; stepBattle(T, 0.01); T.wave = 99; T.damage = 26; const U = newBattle(); U.t = WAVES[0].t - 0.001; stepBattle(U, 0.01); U.wave = 99; U.damage = 26; let told = 0;
  check(T.enemies.every((e) => e.passes >= 3), 'an attacker comes back until he is shot down');
  for (const e of T.enemies) { e.hp = 1; strike(T, [e.p[0], e.p[1], e.p[2] - 20], [e.p[0], e.p[1], e.p[2] + 20]); }
  U.enemies.length = 0; for (let t = 0; t < 8; t += 1 / 60) { told += stepBattle(T, 1 / 60).filter((e) => e.type === 'mend').length; stepBattle(U, 1 / 60); }
  check(told === 1 && Math.abs(T.damage - (26 - RAID.mend)) < 0.1 && U.damage === 26, `the crew patches ${RAID.mend} after an attack shot down, nothing after one left alone (${T.damage.toFixed(1)}, ${U.damage.toFixed(1)})`);
  // the ship is lost and the raid taken up again from the last attack
  const V = newBattle(); for (let t = 0; t < 56; t += 1 / 60) { V.damage = 0; stepBattle(V, 1 / 60); } V.damage = 72; V.kills = 4; V.eng[0].s = 'out'; V.eng[0].tried = true; V.eng[1].s = 'out'; const C = newCrew(); C.at = 2; const S = saveRaid(V, C);
  for (let t = 0; t < 30; t += 1 / 60) stepBattle(V, 1 / 60); V.damage = 100; stepBattle(V, 0.01);
  const copyless = (s, kills) => takeUp({...s, b: {...s.b, kills}}), one = takeUp(S), two = (one.b.enemies.length = 0, takeUp(S));
  check(V.phase === 'lost' && two.b.phase === 'run' && two.b.wave === 2 && Math.abs(two.b.t - 56) < 0.1 && two.b.damage === RAID.again && two.b.kills === 4 && two.b.enemies.length > 0 && two.crew.at === 2, 'a lost raid goes on from the last attack, with the kills so far and the ship patched, as often as he likes');
  { const N = copyless(S, 0); check(N.b.damage === 72, 'who shot nobody down gets no patched ship'); }
  check(two.b.eng[1].s === 'ok' && two.b.eng[0].s === 'out', 'the engines are as good as the ship is');
}
let r = null;
check(e0.hp0 < ENEMY.hp.bf109 && e0.hp0 - 1 === e0.hp, 'the first attack takes fewer hits to bring down');
for (let i = e0.hp; i > 0; i--) r = strike(B, [0, 0, -450], [0, 0, -550]);
{ const T = newBattle(); T.wave = 2; T.t = WAVES[2].t; stepBattle(T, 0.01); check(T.enemies.length === WAVES[2].n && T.enemies.every((e) => !e.easy && e.hp === ENEMY.hp[e.kind]), 'from the third attack on they are at full strength'); }
check(r?.kill && B.kills === 1 && e0.state === 'down', 'enough hits bring him down');
check(strike(B, [0, 0, -450], [0, 0, -550]) === null, 'a falling fighter soaks up no more rounds');
ev = [];
for (let t = 0; t < ENEMY.fall + 0.5; t += 1 / 60) ev.push(...stepBattle(B, 1 / 60));
check(ev.some((x) => x.type === 'boom') && !B.enemies.includes(e0), 'he falls, explodes and is gone');

B = newBattle();
for (let t = 0; t < TARGET_AT - 1; t += 1 / 30) { stepBattle(B, 1 / 30); B.damage = 0; }
check(B.wave === WAVES.length, 'every wave comes before the drop');
check(clockOf([0, 0, -100]) === "twelve o'clock" && clockOf([100, 60, 0]) === "three o'clock high" && clockOf([0, -80, 100]) === "six o'clock low" && clockOf([-100, 0, 0]) === "nine o'clock", 'positions are called by the clock');

// ---- instruments and the interphone
check(instruments(0, 0).toTarget === TARGET_AT && instruments(TARGET_AT + 5, 0).toTarget === 0, 'time to target counts down and stops at zero');
for (let t = 0; t < 400; t += 3) { const v = instruments(t, 0); if (Math.abs(v.altitude - journey(t).feet) > 300 || v.airspeed < 140 || v.airspeed > 175) { check(false, `instruments stay believable at ${t}`); break; } }
{
  const a = journey(20), c = journey(192), d = journey(300);
  check(a.top < -1500 && a.murk === 0 && a.under === 0 && a.city === 0, 'the raid opens above the cloud, under the stars');
  check(c.murk > 0.95 && c.under < 0.2 && c.storm > 0.9, 'then it is inside the cloud, in the storm');
  check(d.under > 0.99 && d.murk < 0.01 && d.city === 1 && d.ground === GROUND, 'and comes out underneath, over the city');
  let jump = 0;
  for (let t = 0; t < 380; t += 0.1) jump = Math.max(jump, Math.abs(journey(t + 0.1).top - journey(t).top));
  check(jump < 8, 'the descent has no steps in it');
  check(instruments(TARGET_AT, 0).altitude < 8500, 'the altimeter comes down with it');
}
check(instruments(10, 80).airspeed < instruments(10, 0).airspeed && instruments(10, 80).altitude < instruments(10, 0).altitude, 'a hurt ship is slower and lower');
check(mmss(360) === '6:00' && mmss(59.2) === '1:00' && mmss(9) === '0:09', 'the countdown reads minutes and seconds');
B = newBattle();
let crew = newCrew(), said = [];
const cool = {locked: false};
const jammed = {locked: true};
for (let t = 0; t < 370; t += 1 / 30) { said.push(...stepCrew(crew, B, stepBattle(B, 1 / 30), cool)); B.damage = 0; }
check(said[0]?.who === 'PILOT', 'the pilot speaks first');
const called = (w) => said.filter((s) => new RegExp('^' + w.call.replace(/[.]/g, '\\.').replace('{}', "[a-z]+ o'clock( high| low)?") + '$', 'i').test(s.text));
for (const w of WAVES) check(called(w).length === 1, `called once: ${w.call}`);
check(called(WAVES[0])[0].who === 'TOP' && called(WAVES[3])[0].who === 'TAIL', 'the gunner who can see them calls them');
check(said.some((s) => s.text.startsWith('Bombs away')), 'the bombardier calls the drop');
B = newBattle(); crew = newCrew();
B.damage = 55;
said = stepCrew(crew, B, [], cool);
check(said.length === 2 && said[1].text.includes('oil') && stepCrew(crew, B, [], cool).length === 0, 'damage is called once a threshold');
B.kills = 2; B.downed = ['fw190', 'bf109'];
said = stepCrew(crew, B, [], cool);
check(said[0].text === 'Got him! Focke-Wulf going down' && said[1].text === 'Scratch one one-oh-nine', 'each kill is called by type');
B = newBattle(); crew = newCrew();
B.t = 50; B.kills = 1; B.downed = ['bf109'];
check(!stepCrew(crew, B, [], cool).some((s) => s.text.includes('Double')), 'one kill is not a double');
B.t = 51.5; B.kills = 2; B.downed.push('bf109');
check(stepCrew(crew, B, [], cool).some((s) => s.text.includes('Double kill')), 'a second within two and a half seconds is called as a double');
B.t = 60; B.kills = 3; B.downed.push('fw190');
check(!stepCrew(crew, B, [], cool).some((s) => s.text.includes('Double')), 'a later kill is not');
crew = newCrew(); B = newBattle();
check(stepCrew(crew, B, [], jammed).some((s) => /jammed/i.test(s.text)) && !stepCrew(crew, B, [], jammed).length, 'a jam is called once,, in one of his words');
clearJam(jammed); jammed.locked = true;
check(stepCrew(crew, B, [], jammed).some((s) => /jammed/i.test(s.text)), 'and called again the next time it jams');

// ---- under fire they swear, not constantly
B = newBattle(); crew = newCrew(); B.t = 100; crew.at = 99;
B.enemies.push({state: 'run', firing: true, p: [0, -300, 600]});
said = stepCrew(crew, B, [], cool);
check(said.length === 1 && said[0].text === "Hell, six o'clock low!", 'under fire a man swears and says where from');
B.t += FIRED_GAP - 1;
check(!stepCrew(crew, B, [], cool).length, 'and holds his tongue for a while');
B.t += 2;
check(stepCrew(crew, B, [], cool).length === 1, 'then another does');

// ---- sent to the right gun
check(canReach('top', [0, 600, -600]) && !canReach('ball', [0, 600, -600]), 'the top reaches what is high and the ball does not');
check(canReach('ball', [300, -700, 0]) && !canReach('top', [300, -700, 0]) && !canReach('tail', [300, -700, 0]), 'only the ball reaches what is underneath');
check(canReach('tail', [0, 60, 800]) && !canReach('tail', [0, 60, -800]), 'the tail reaches astern and not ahead');
const foe = (p) => ({state: 'run', firing: false, p, prey: null});
let sd = newSender(), calls = [];
const spin = (b, st, secs) => { const out = []; for (let t = 0; t < secs; t += 0.1) { const c = stepSender(sd, b, 0.1, st); if (c) out.push(c); } return out; };
B = newBattle(); B.enemies = [foe([0, 800, -700])];
check(!spin(B, 'ball', SEND.hold - 0.3).length && sd.to === null, 'nobody says anything for the first second');
calls = spin(B, 'ball', 1);
check(calls.length === 1 && calls[0].key === 'to-top' && calls[0].text === 'Get to the top gun!' && sd.to === 'top', 'a fighter above a ball gunner: get to the top gun, and the top plate lights');
check(!spin(B, 'ball', SEND.gap - 2).length && sd.to === 'top', 'it is not said again straight away, the plate stays lit');
check(spin(B, 'ball', 3).length === 1, 'it is said again if he still has not gone');
calls = spin(B, 'top', 1);
check(calls.length === 1 && calls[0].key === 'roger' && sd.to === null, 'he goes, he gets a Roger, the plate goes out');
sd = newSender(); B.enemies = [foe([200, -800, 100])];
check(spin(B, 'top', 2)[0]?.key === 'to-ball', 'underneath a top gunner: switch to the ball');
sd = newSender(); B.enemies = [foe([0, 250, 900])];
check(!spin(B, 'tail', 4).length && sd.to === null, 'a gunner who can reach them is left alone');
sd = newSender(); B.enemies = [foe([0, 400, 900]), foe([60, 420, 950])];
check(spin(B, 'ball', 2)[0]?.key === 'to-tail', 'high behind a ball gunner: switch to rear gunner');
sd = newSender(); B.enemies = [foe([0, 800, -700]), foe([0, -800, -700])];
check(!spin(B, 'ball', 4).length, 'if even one is in reach, nobody sends him away');
sd = newSender(); B.enemies = [foe([0, 1800, -1800])];
check(!spin(B, 'ball', 4).length, 'fighters still a long way out are not worth a call');
sd = newSender(); B.enemies = [foe([0, 800, -700])]; spin(B, 'ball', 2);
B.enemies = [];
spin(B, 'ball', 0.5);
check(sd.to === null, 'the plate goes out when they are gone');

// ---- the recordings: a clock call is only played for a fighter who is really there
import('./js/voice.js');
const {clipFor} = await import('./js/voice.js');
const {readFileSync, existsSync} = await import('node:fs');
const clips = JSON.parse(readFileSync(new URL('./voice/clips.json', import.meta.url)));
// nobody who lived speaks, is called or dies in the mission, and no recording says a real crewman's name
const real = [...DEAD, ...TAKEN].map(([n]) => n.split(' ').at(-1)), madeUp = [...FELL, ...REST].map(([n]) => n.split(' ').at(-1));
check(real.length === 10 && madeUp.length === 10 && !madeUp.some((n) => real.includes(n)), 'ten men on the page of record, ten made-up men in the mission, no name in both');
const words = JSON.stringify(BEATS) + SHIP;
check(!real.some((n) => words.includes(n)) && !/Sizzle|42-29952|MACR|305th|364th/.test(words), 'no real man and no real ship in the words of the mission');
check(FELL.every(([n]) => words.includes(n.split(' ').at(-1)) || words.includes(n.split(' ').at(-2))), 'every man on the list of those who stopped answering is called in the mission');
check(!clips.some((c) => /\bVin\b/.test(c.text)), 'no recorded line speaks the name of a real crewman');
check(clips.length >= 15 && clips.every((c) => c.text && c.who && existsSync(new URL('./voice/' + c.file, import.meta.url))), `every recording in the list is in the folder (${clips.length})`);
check(clipFor(clips, [0, 500, 900])?.id === 'six-high', "a fighter high astern is called six o'clock up");
check(clipFor(clips, [0, -500, 900]) === null, 'nobody calls "six o\'clock up" for one low astern');
check(clipFor(clips, [-900, 0, 0])?.hour === 9 && clipFor(clips, [900, 0, 0])?.hour === 3, "nine o'clock is nine and three is three");
check(clipFor(clips, [500, 600, -860])?.id === 'one-high' && clipFor(clips, [500, 0, -860]) === null, "one o'clock high, and only when he is high");
check(clipFor(clips, [860, 0, 500]) === null, "four o'clock has no recording, so it goes unvoiced");

// ---- flak and the two endings
B = newBattle();
let bursts = [], early = 0;
for (let t = 0; t < TARGET_AT - 0.5; t += 1 / 30) {
  const before = B.damage;
  B.enemies.length = 0;
  for (const e of stepBattle(B, 1 / 30)) if (e.type === 'flak') { bursts.push({...e, t: B.t}); if (B.t < FLAK.from) early++; }
  B.enemies.length = 0;
}
check(!early && bursts.length > 120, `flak starts at the coast (${bursts.length} bursts)`);
check(bursts.filter((e) => e.t > 310).length > bursts.filter((e) => e.t < 258).length * 1.5, 'it thickens toward the target');
check(bursts.every((e) => Math.hypot(...e.p) > 25), 'no burst opens inside the ship');
check(B.damage > 25 && B.damage < 95, `flak alone hurts but does not finish the ship (${B.damage.toFixed(0)})`);

B = newBattle(); B.t = TARGET_AT - 0.01; B.wave = WAVES.length;
ev = stepBattle(B, 0.05);
check(B.phase === 'drop' && ev.some((e) => e.type === 'drop'), 'alive at the target: the bombs go');
ev = [];
for (let t = 0; t < FALL_TIME + 1; t += 1 / 30) ev.push(...stepBattle(B, 1 / 30));
check(B.phase === 'won' && ev.filter((e) => e.type === 'end').length === 1 && !ev.some((e) => e.type === 'drop'), 'the fall plays out once and the run is won');
check(stepBattle(B, 1).length === 0, 'nothing happens after the end');

B = newBattle(); B.t = 100; B.wave = WAVES.length; B.damage = 100.2;
ev = stepBattle(B, 0.05);
check(B.phase === 'lost' && ev.some((e) => e.type === 'lost'), 'a ship with nothing left is lost');
ev = [];
for (let t = 0; t < LOST_TIME + 1; t += 1 / 30) ev.push(...stepBattle(B, 1 / 30));
check(B.phase === 'dead' && ev.filter((e) => e.type === 'end').length === 1, 'and the run ends in defeat');

B = newBattle();
for (let t = 0; t < TARGET_AT + 30 && B.phase !== 'dead' && B.phase !== 'won'; t += 1 / 30) stepBattle(B, 1 / 30);
check(B.phase === 'dead' && B.t > 90, `a gunner who never fires loses, but not in the first minute and a half (${B.t.toFixed(0)} s)`);
B = newBattle();
for (let t = 0; t < TARGET_AT + 30 && B.phase !== 'dead' && B.phase !== 'won'; t += 1 / 30) { stepBattle(B, 1 / 30); B.enemies = B.enemies.filter((e) => Math.hypot(...e.p) > 520); }
check(B.phase === 'won', `a gunner who stops them by 500 m reaches the target (${B.damage.toFixed(0)} damage)`);

// ---- what a hurt ship looks like
check(!engineFires(30).length && engineFires(45).length === 1 && !engineFires(45)[0].fire, 'a lightly hit ship is clean, then one engine trails smoke');
check(engineFires(75)[0].fire && engineFires(95).length === 3, 'it catches fire, and by the end three engines are trailing');

// ---- skipping the quiet
B = newBattle(); B.t = 30; B.wave = 1;
check(skipTo(B) === WAVES[1].t - 1, 'a clear sky skips to just before the next wave');
B.enemies.push({state: 'run'});
check(skipTo(B) === null, 'no skipping while a bandit is flying');
B.enemies = [{state: 'down'}]; B.t = WAVES[1].t - 3;
check(skipTo(B) === null, 'no skipping when the next wave is moments away');
B = newBattle(); B.t = 196; B.wave = 5;
check(skipTo(B) === FLAK.from, 'the skip stops where the flak starts');
B.t = 260;
check(skipTo(B) === null, 'the flak cannot be skipped');

// ---- the lull
B = newBattle(); B.t = 60; B.wave = 2;
for (let t = 0; t < LULL - 1; t += 0.5) stepLull(B, 0.5);
check(B.t === 60, 'a short clear spell is left alone');
stepLull(B, 1.5);
check(B.t === WAVES[2].t - 1, 'a long one runs on to just before the next wave');
B = newBattle(); B.t = 60; B.wave = 2; B.enemies.push({state: 'run'});
for (let t = 0; t < 30; t++) stepLull(B, 1);
check(B.t === 60, 'the clock never jumps while a bandit is up');
B = newBattle(); B.t = 290; B.wave = 7;
for (let t = 0; t < 30; t++) stepLull(B, 1);
check(B.t === 290, 'nor during the flak');

// ---- our squadmates go down
const run = (b, secs, each) => { const out = []; for (let t = 0; t < secs; t += 1 / 30) { poseSquad(b.squad, 1 / 30); for (const e of stepBattle(b, 1 / 30)) out.push({...e, t: b.t}); each?.(b); } return out; };
B = newBattle();
let preyed = 0, strafed = 0;
ev = run(B, TARGET_AT - 0.2, (b) => { b.damage = 0; for (const e of b.enemies) if (e.prey != null) { preyed++; if (e.firing) strafed++; } });
let dead = B.squad.ships.filter((x) => !x.escort && x.state !== 'ok');
check(B.squad.next === LOSSES.length && bombersLost(B) === LOSSES.length, `a full run costs the box a handful of bombers (${bombersLost(B)})`);
check(preyed > 0 && strafed > 0, 'fighters turn onto a bomber in the box and fire at her');
let booms = ev.filter((e) => e.type === 'shipboom').map((e) => e.t);
check(booms.length >= 4 && booms[0] < 90 && booms.some((t) => t > FLAK.from), `they go down spread through the run (${booms.map((t) => t.toFixed(0)).join(' ')})`);
check(LOSSES.filter((l) => l.cause === 'flak').length >= 3 && LOSSES.filter((l) => l.t > FLAK.from).length / (TARGET_AT - FLAK.from) > LOSSES.filter((l) => l.t < FLAK.from).length / FLAK.from, 'and faster once the flak starts');
check(dead.every((x) => Math.hypot(x.x, x.y, x.z) < SQUAD.near), 'every one of them is a ship near enough to watch');
let lines = ev.filter((e) => e.type === 'say');
check(lines.some((e) => /hit|wounded|co-pilot/i.test(e.text)) && lines.some((e) => /fire|cockpit/i.test(e.text)) && lines.some((e) => /chute/i.test(e.text)), 'the interphone has them hit, burning, and their chutes counted');
check(ev.some((e) => e.type === 'chute') && ev.filter((e) => e.type === 'shipboom' && e.big).length >= 2, 'men bail out of the ones that fall, and some blow up');

B = newBattle(); B.wave = 99; B.t = 250;
B.squad.plan = [{t: 0, cause: 'flak', fate: 'burn'}];
ev = run(B, 0.2, (b) => { b.damage = 0; });
let v = B.squad.ships.find((x) => x.state === 'hit');
check(v && v.by === 'flak' && ev.some((e) => e.type === 'flak') && ev.some((e) => e.type === 'say' && e.who === v.name.toUpperCase()), 'flak hits a bomber and she calls it herself');
run(B, SQUAD.hit + 0.2, (b) => { b.damage = 0; });
check(v.state === 'fire', 'she catches fire');
run(B, SQUAD.fire, (b) => { b.damage = 0; });
check(v.state === 'falling', 'she falls out of formation');
const y0 = v.pos[1];
ev = run(B, SQUAD.fall + 0.5, (b) => { b.damage = 0; });
check(v.state === 'gone' && v.pos[1] < y0 - 300 && ev.some((e) => e.type === 'shipboom' && e.id === v.id), 'and goes down until she is gone');

B = newBattle(); B.wave = 99; B.t = 250;
B.squad.plan = [{t: 0, cause: 'flak', fate: 'explode'}];
const want = B.squad.ships[3];
B.squad.look = [{o: [0, 0, 0], d: want.pos.map((c) => c / Math.hypot(...want.pos))}];
B.squad.rnd = () => 0.5;
run(B, 0.2);
check(want.state === 'hit', 'the ship that goes is the one a gunner is looking at');

B = newBattle(); B.wave = 99; B.t = 20; run(B, 0.1);
B.t = 350;
ev = run(B, 2, (b) => { b.damage = 0; });
check(B.squad.next === 1, 'the clock jumping forward does not drop them all at once');
run(B, SQUAD.gap, (b) => { b.damage = 0; b.t = 350; });
check(B.squad.next === 2, 'the next follows after a decent interval');

// ---- your own guns
const quiet = () => { const b = newBattle(); b.wave = 99; b.t = 30; b.squad.plan = []; return b; };
const shootAt = (b, x, n, owner = 0) => { let h = null; for (let i = 0; i < n; i++) h = strikeFriend(b, [x.pos[0], x.pos[1] + 30, x.pos[2]], [x.pos[0], x.pos[1] - 30, x.pos[2]], owner); return h; };
B = quiet();
let q = B.squad.ships[2];
check(strikeFriend(B, [q.pos[0], q.pos[1] + 30, q.pos[2] - 40], [q.pos[0], q.pos[1] - 30, q.pos[2] - 40]) === null, 'a round that passes a bomber misses her');
check(shootAt(B, q, 1)?.id === q.id, 'a round through a friendly bomber hits her');
check(!run(B, 0.1).some((e) => e.type === 'say'), 'one stray round goes unremarked');
shootAt(B, q, SQUAD.ff.warn);
ev = run(B, 0.1);
check(ev.filter((e) => e.type === 'say' && e.text.startsWith('Check your fire')).length === 1 && B.phase === 'run' && q.state === 'ok', 'a few get an angry warning and no more');
ev = run(B, SQUAD.forgetAfter + 4);
check(q.ff === 0 && q.state === 'ok', 'and are forgotten once the gunner stops');
shootAt(B, q, SQUAD.ff.smoke);
check(q.state === 'hit' && q.by === 'you' && B.phase === 'run', 'keep on and she smokes');
shootAt(B, q, SQUAD.ff.fire - SQUAD.ff.smoke);
check(q.state === 'fire' && B.phase === 'run', 'then she burns');
let k = shootAt(B, q, SQUAD.ff.kill - SQUAD.ff.fire, 1);
check(k.kill && B.phase === 'shot' && B.shame.name === q.name && B.shame.owner === 1, 'then she is finished, and it is known whose guns did it');
check(shootAt(B, B.squad.ships[4], 3) === null, 'the guns count for nothing after that');
check(!stepCrew(newCrew(), {...B, t: 215}, [], cool).length, 'and nobody calls the navigation over it');
ev = run(B, SHOT_HIT + 0.2);
check(ev.some((e) => e.type === 'shot') && ev.some((e) => e.type === 'shothit') && q.state === 'gone' && B.phase === 'shot', 'she comes over burning, into our ship');
ev = run(B, SHOT_TIME);
check(B.phase === 'dead' && ev.filter((e) => e.type === 'end').length === 1 && bombersLost(B) === 1, 'and the run ends in defeat, with her counted');

B = quiet(); B.damage = 0;
q = B.squad.ships.find((x) => x.escort);
for (let i = 0; i < SQUAD.ffEscort.kill; i++) shootAt(B, q, 1);
check(B.phase === 'shot' && B.shame.escort && bombersLost(B) === 0, 'an escort shot down ends it too, and is not counted a bomber');

B = quiet();
q = B.squad.ships[5]; q.state = 'fire'; q.by = 'flak'; q.fate = 'burn';
shootAt(B, q, 400);
check(B.phase === 'run' && q.ff === 0, 'a ship already burning from flak cannot be pinned on you');

// the storm (js/weather.js)
{
  const {weather, fogDensity, markRange, newLightning, stepLightning, strikeLight} = await import('./js/weather.js');
  check(weather(20).rain === 0 && weather(20).veil === 0 && weather(20).storm === 0, 'the run opens dry, under the stars');
  check(weather(190).rain > 0.9 && weather(190).veil > 0.95 && weather(190).storm > 0.9, 'at 190 it is the heart of the storm');
  check(weather(286).rain > 0.5 && weather(327).rain > 0.5 && weather(306).rain < 0.4, 'over the city it comes in showers');
  check(weather(372).rain === 0, 'and it has stopped by the drop');
  let step = 0;
  for (let t = 0; t < 400; t += 0.1) for (const k of ['rain', 'veil', 'storm']) step = Math.max(step, Math.abs(weather(t + 0.1)[k] - weather(t)[k]));
  check(step < 0.03, 'the weather has no sudden steps');
  const see = [];
  for (let c = 0; c < 120; c += 0.25) see.push(1 - Math.exp(-((50 * fogDensity(1, c)) ** 2)));
  check(Math.min(...see) < 0.3 && Math.max(...see) > 0.85, 'at the worst the bomber fifty metres off comes out of the murk and goes back into it');
  check(markRange(fogDensity(1, 3), 0) < 1300 && markRange(fogDensity(1, 3), 0) >= 400, 'in the murk only closer fighters are boxed');
  check(markRange(fogDensity(1, 3), 0.5) === Infinity && markRange(fogDensity(0, 3), 0) === Infinity, 'lightning and clear air box them all');
  let seed = 7;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const L = newLightning(rnd), flashes = [], delays = [];
  let was = 0, rising = false, low = 0, forks = 0, sheets = 0, born = [], heard = 0;
  for (let t = 0; t < 4000; t += 1 / 60) {
    const s = stepLightning(L, 1 / 60, 1);
    if (s) { born.push(t); s.fork ? forks++ : sheets++; delays.push(s.thunderIn); }
    heard += L.heard.length;
    const f = L.strike ? strikeLight(L.strike, L.age) : 0;
    if (f > was + 1e-4) { if (!rising) { rising = true; low = was; } }
    else if (rising && f < was) { rising = false; if (was - low > 0.1) flashes.push(t); }
    was = f;
  }
  let most = 0;
  for (let i = 0, j = 0; i < flashes.length; i++) { while (flashes[i] - flashes[j] > 1) j++; most = Math.max(most, i - j + 1); }
  check(flashes.length > 300 && most <= 3, `never more than three flashes in any second (most seen: ${most})`);
  check(forks > 100 && sheets > 100, 'there are forks and there are sheet flashes');
  check(Math.min(...delays) > 1.3 && Math.max(...delays) <= 16 && heard > born.length - 8, 'every strike is heard, after the time sound takes to reach us');
  const gaps = born.slice(1).map((t, i) => t - born[i]);
  check(Math.max(...gaps) > 3 * Math.min(...gaps), 'and they come irregularly');
}

// ---- damage in three stages, balance, and engine failure
{
  check(stageOf(10) === 1 && stageOf(33) === 2 && stageOf(65.9) === 2 && stageOf(66) === 3, 'damage has three stages: 33 and 66');
  // not every burst lands: a firing fighter sitting at 400 m for 30 s does damage in jolts, well under the old steady 0.8 a second
  const A = newBattle(); A.enemies.push({id: 1, kind: 'bf109', hp: 12, p: [0, 0, -400], v: [0, 0, 0], state: 'run', passes: 9, aim: [0, 0, 0], t: 0, firing: false, ph: 0});
  let hits = 0, steps = 0;
  for (let t = 0; t < 30; t += 1 / 60) { const e = stepBattle(A, 1 / 60); hits += e.filter((x) => x.type === 'hit').length; steps++; A.enemies[0].p = [0, 0, -400]; A.enemies[0].v = [0, 0, 0]; A.enemies[0].state = 'run'; A.t = 10; A.wave = 99; }
  check(hits > 0 && hits < 30 / BURST * 0.8 && A.damage < 0.8 * 30 * 0.9, `not every burst hits (${hits} of ${Math.round(30 / BURST)}, damage ${A.damage.toFixed(1)})`);
  // an engine malfunctions at its damage, is called, and either restarts or is lost; never both, never twice
  const E = newBattle(); E.wave = 99; E.damage = ENG_AT[0] + 1;
  let evs = stepBattle(E, 0.1);
  check(E.eng[0].s === 'mal' && evs.some((x) => x.type === 'engine' && x.to === 'mal' && x.k === 0), 'engine one malfunctions at its damage');
  const said2 = stepCrew(newCrew(), E, evs, {locked: false});
  check(said2.some((s) => s.text === 'Engine one malfunction, attempting restart.'), 'and the crew says so');
  check(!engineFires(E.damage, E.eng).some((f) => f.fire) && engineFires(E.damage, E.eng).length === 1, 'it trails smoke, not fire, while it malfunctions');
  const E2 = newBattle(); E2.wave = 99; E2.manual = true; E2.damage = ENG_AT[1] + 1; stepBattle(E2, 0.1);
  const ev2 = []; restartEngine(E2, 1, false, ev2);
  check(E2.eng[1].s === 'out' && stepCrew(newCrew(), E2, ev2, {locked: false}).some((s) => s.text === 'Lost engine two, emergency!'), 'a failed restart loses the engine, with the emergency call');
  check(!restartEngine(E2, 1, true), 'a lost engine cannot be restarted');
  const E3 = newBattle(); E3.wave = 99; E3.manual = true; E3.damage = ENG_AT[2] + 1; stepBattle(E3, 0.1);
  const d0 = E3.damage; restartEngine(E3, 2, true); check(E3.eng[2].s === 'ok' && E3.damage < d0, 'a restart that takes brings the engine back and shakes off a little damage');
  for (let t = 0; t < 12; t += 0.1) { E3.damage = Math.max(E3.damage, ENG_AT[2] + 1); stepBattle(E3, 0.1); }
  check(E3.eng[2].s === 'ok', 'a restarted engine does not malfunction again');
  const E4 = newBattle(); E4.wave = 99; E4.manual = true; E4.damage = ENG_AT[3] + 1; for (let t = 0; t < 12; t += 0.1) { E4.damage = ENG_AT[3] + 1; stepBattle(E4, 0.1); }
  check(E4.eng[3].s === 'out', 'left alone with the drill on, a malfunction runs out and the engine is lost');
  check(instruments(10, 50, E4.eng).airspeed < instruments(10, 50, newBattle().eng).airspeed, 'a lost engine costs airspeed');
}

{ // the full sky: lone fighters come to the gun, stop beside us, and go; they never fly through us and never keep the clock from running on
  const {stepSky, SKY} = await import('./js/rules.js'); const T = newBattle(5); T.wave = 99; T.t = SKY.from; const look = {az: 1.2, el: 0.2}; let close = 1e9, mostN = 0, inArc = true, held = 0, n = 0, start = 1e9, side = 0;
  for (let i = 0; i < 60 * 40; i++) { T.t = SKY.from + 1; const e = stepSky(T, 1 / 60, look); if (e) { n++; const far = Math.hypot(...e.p), a = Math.abs(Math.atan2(e.p[0], -e.p[2]) - look.az); if (a < 0.8 + 0.2) start = Math.min(start, far); else side++; inArc &&= a < 1.2; } stepBattle(T, 1 / 60);
    for (const x of T.enemies) { const d = Math.hypot(...x.p); close = Math.min(close, d); if (d < 150) held += 1 / 60; } mostN = Math.max(mostN, T.enemies.filter((x) => x.state === 'run').length); }
  check(n >= 6 && inArc, `lone fighters keep coming, ahead of the gun the player is on (${n} in 40 s)`); check(start >= 1400 && side > 0, `they come out of the dark from far off or in past the edge of the glass (${side}), never out of nothing inside the view`); check(close > 45, `and never through our own ship (closest ${close.toFixed(0)} m)`);
  check(mostN <= SKY.most + 1 && held > 20, `at most ${SKY.most + 1} at once, and there is somebody within 150 m most of the time (${held.toFixed(0)} fighter seconds in 40)`);
  { // a lone fighter the gunner cannot see does not shoot; a fighter close and in view most of the time (tests/inview.mjs plays a gunner who shoots them down)
    const U = newBattle(9); U.wave = 99; U.t = SKY.from + 1; const e = stepSky(U, 1 / 60, look) || (U.skyIn = 0, stepSky(U, 1 / 60, look)); let blind = 0, seen = 0;
    for (let i = 0; i < 60 * 12; i++) { U.t = SKY.from + 1; stepSky(U, 1 / 60, {az: look.az + Math.PI, el: 0.2}); stepBattle(U, 1 / 60); if (U.enemies.includes(e) && e.firing && Math.cos(Math.atan2(e.p[0], -e.p[2]) - look.az - Math.PI) < 0.4) blind++; }
    for (let i = 0; i < 60 * 12; i++) { U.t = SKY.from + 1; stepSky(U, 1 / 60, look); stepBattle(U, 1 / 60); seen += U.enemies.some((x) => x.firing); }
    check(blind === 0 && seen > 0, `a lone fighter never fires from where the gunner is not looking (${blind} frames; ${seen} from in front)`); }
  T.lull = 0; T.enemies = T.enemies.filter((x) => x.lone); stepLull(T, 1); check(T.lull === 1, 'a lone fighter does not hold up the clock'); }
// the page asks for every code file at once; a file missing from that list costs one more trip before START
{ const {readFileSync} = await import('node:fs'), page = new URL('./index.html', import.meta.url), html = readFileSync(page, 'utf8'), asked = [...html.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map((m) => new URL(m[1], page).href);
  const map = JSON.parse(html.match(/<script type="importmap">([^]*?)<\/script>/)[1]).imports, need = new Set(), look = (u) => {
    if (need.has(u)) return; need.add(u); if (!u.startsWith('file:')) return;
    for (const m of readFileSync(new URL(u), 'utf8').matchAll(/^\s*(?:import|export)\b[^;]*?from\s*['"]([^'"]+)['"]/gm)) {
      const k = Object.keys(map).find((x) => x === m[1] || (x.endsWith('/') && m[1].startsWith(x))); look(k ? map[k] + m[1].slice(k.length) : new URL(m[1], u).href); } };
  for (const f of ['loading', 'images', 'main']) look(new URL(`./js/${f}.js`, import.meta.url).href);
  const missing = [...need].filter((u) => !asked.includes(u)), extra = asked.filter((u) => !need.has(u) && !u.includes('/three.core.js'));
  check(/<template id="code">[^]*modulepreload[^]*<\/template>/.test(html) && !html.replace(/<template id="code">[^]*?<\/template>/, '').includes('modulepreload') && html.indexOf('await import(') > html.indexOf("await new Promise((yes) => { document.getElementById('ageYes')") && html.indexOf("await new Promise((yes) => { document.getElementById('ageYes')") > 0, 'and none of it runs before the age question is answered (its files may be fetched)');
  check(need.size > 35 && !missing.length && !extra.length, `every code file is asked for at once (${need.size}; missing: ${missing.join(', ') || 'none'}; not needed: ${extra.join(', ') || 'none'})`); }
process.exit(bad ? 1 : 0);
