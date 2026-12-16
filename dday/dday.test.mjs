// D-Day's rules, no browser:  node dday/dday.test.mjs
import {stepLull, LULL, skipTo, engineFires, FLAK, FALL_TIME, LOST_TIME, newCrew, stepCrew, instruments, mmss, TARGET_AT, newBattle, stepBattle, strike, clockOf, WAVES, ENEMY, STATIONS, ORDER, GUN, D2R, clampAim, slew, dirOf, newGun, stepGun, formation, escorts, wrap} from './js/rules.js';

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
  t = 0;
  while (g.locked && t < 30) { stepGun(g, false, 1 / fps); t += 1 / fps; }
  check(t > 2 && t < 3, `${fps} fps: they cool enough to fire again in about 2.5 s (${t.toFixed(1)})`);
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
check(B.enemies.every((e) => Math.hypot(...e.p) > 1500 && e.p[2] < 0 && e.p[1] > 0), 'it comes from twelve o\'clock high, a long way out');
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
let r = null;
for (let i = 1; i < ENEMY.hp.bf109; i++) r = strike(B, [0, 0, -450], [0, 0, -550]);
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
for (let t = 0; t < 400; t += 3) { const v = instruments(t, 0); if (Math.abs(v.altitude - 20000) > 300 || v.airspeed < 140 || v.airspeed > 175) { check(false, `instruments stay believable at ${t}`); break; } }
check(instruments(10, 80).airspeed < instruments(10, 0).airspeed && instruments(10, 80).altitude < instruments(10, 0).altitude, 'a hurt ship is slower and lower');
check(mmss(360) === '6:00' && mmss(59.2) === '1:00' && mmss(9) === '0:09', 'the countdown reads minutes and seconds');
B = newBattle();
let crew = newCrew(), said = [];
const cool = {locked: false};
for (let t = 0; t < 370; t += 1 / 30) { said.push(...stepCrew(crew, B, stepBattle(B, 1 / 30), cool)); B.damage = 0; }
check(said[0]?.who === 'PILOT', 'the pilot speaks first');
for (const w of WAVES) check(said.filter((s) => s.text === w.call).length === 1, `called once: ${w.call}`);
check(said.find((s) => s.text === WAVES[0].call).who === 'TOP' && said.find((s) => s.text === WAVES[3].call).who === 'TAIL', 'the gunner who can see them calls them');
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
check(stepCrew(crew, B, [], {locked: true}).some((s) => s.who === 'ENGINEER') && !stepCrew(crew, B, [], {locked: true}).length, 'hot barrels are called once');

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
check(skipTo(B) === WAVES[1].t - 3, 'a clear sky skips to just before the next wave');
B.enemies.push({state: 'run'});
check(skipTo(B) === null, 'no skipping while a bandit is flying');
B.enemies = [{state: 'down'}]; B.t = WAVES[1].t - 7;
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
check(B.t === WAVES[2].t - 3, 'a long one runs on to just before the next wave');
B = newBattle(); B.t = 60; B.wave = 2; B.enemies.push({state: 'run'});
for (let t = 0; t < 30; t++) stepLull(B, 1);
check(B.t === 60, 'the clock never jumps while a bandit is up');
B = newBattle(); B.t = 290; B.wave = 7;
for (let t = 0; t < 30; t++) stepLull(B, 1);
check(B.t === 290, 'nor during the flak');

process.exit(bad ? 1 : 0);
