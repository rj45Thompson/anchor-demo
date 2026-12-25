// MINE-2..4. game.js is imported; offer(), learn(), stuffed() and watch() are cut out of the shipped minebot/index.html and evaluated with small stubs.
import fs from 'node:fs';
const AD = 'D:/_wt_mb4/minebot/';
const G = await import('file:///' + AD + 'game.js'), html = fs.readFileSync(AD + 'index.html', 'utf8');
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found: ' + a); return html.slice(i, j); };
const quiet = () => {};
// a stand-in for a page element: any class change does nothing
const element = { classList: new Proxy({}, { get: () => quiet }) };
function page(rules) {
  const floats = [];
  const src = cut('const has = (a)', "$('#teachgo')").replace('performance.now() < quiet', 'false')
    + cut('const bits = [], floats = []', 'function watch(dt)').replace('floats = []', 'floats = F')
    + cut('function watch(dt)', '  if (w.turrets.length > prev.turrets)')
    + '}\nreturn {offer, learn, stuffed, watch, rules, floats, at: (x) => { w = x; track(); }};';
  const make = new Function('w', 'rules', 'F', 'BASE', 'running', 'quiet', 'save', 'drawRules', 'boom', 'cue', 'view', '$', 'capOf', src);
  return make(G.createWorld(1), rules, floats, G.BASE, true, 0, quiet, quiet, quiet, quiet, true, () => element, G.capOf);
}
const DT = 0.05;   // the page steps the shift by 0.05 s (index.html:481)
let bad = 0;
const say = (n, ok, t) => { if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', n + ':', t); };
const step = (w, r) => G.step(w, r, DT);

// 1: the game's own advice for a hurt drone
const base = [{ c: 'enemy_near', a: 'SHOOT' }, { c: 'cargo_full', a: 'SELL' }, { c: 'can_build', a: 'BUILD' }, { c: 'can_upgrade', a: 'UPGRADE' }, { c: 'always', a: 'MINE' }];
const pg = page(base.map((r) => ({ ...r }))), hurt = G.createWorld(1);
hurt.wave = 2; hurt.drone.hull = 44; pg.at(hurt);
const o = pg.offer();
console.log('the game offers:', JSON.stringify(o));
pg.learn(o.c, o.a);
console.log('rules after the press:', pg.rules.map((r) => r.c + ':' + r.a).join(' '));
const N = 100;
function many(rules) {
  let win = 0, stuck = 0, worst = 0;
  for (let s = 1; s <= N; s++) {
    const w = G.createWorld(s);
    let idle = 0, mx = 0, sold = 0, c = 0;
    while (!w.over && w.t < 900) {
      step(w, rules);
      const working = w.sold > sold || w.drone.cargo > c + 1e-9;
      if (w.drone.hull < 40 && !working) { idle += DT; mx = Math.max(mx, idle); } else idle = 0;
      sold = w.sold; c = w.drone.cargo;
    }
    win += w.over === 'won'; stuck += mx >= 45; worst = Math.max(worst, mx);
  }
  return { win, stuck, worst: Math.round(worst) };
}
const a = many(base), b = many(pg.rules);
console.log(`control, without that rule: contracts won ${a.win}/${N}; shifts where a hurt drone neither mined nor sold for 45 s on end: ${a.stuck}; longest ${a.worst} s`);
say('with the rule the game offered', b.stuck <= a.stuck + 5, `contracts won ${b.win}/${N}; shifts where a hurt drone neither mined nor sold for 45 s on end: ${b.stuck}; longest ${b.worst} s`);
for (const [n, r] of [['control, no FLEE rule', base], ['with the offered FLEE rule', pg.rules]]) {
  const w = G.createWorld(3); w.nextWave = 1e9; w.drone.hull = 35;
  while (w.t < 300) step(w, r);
  say(n + ', hull 35, no pirate on the field, 300 s', w.sold > 10, `ore sold ${w.sold.toFixed(1)}, hull ${w.drone.hull.toFixed(0)}, ${Math.round(Math.hypot(w.drone.x - G.BASE.x, w.drone.y - G.BASE.y))} from the base`);
}

// 2: the money that floats up over the base
{
  const p = page(G.STARTER.map((r) => ({ ...r }))), w = G.createWorld(1);
  w.nextWave = 1e9; p.at(w);
  while (w.t < 60) { step(w, G.STARTER); p.watch(DT); }
  const said = p.floats.filter((f) => f.text.startsWith('+$')).reduce((x, f) => x + Number(f.text.slice(2)), 0);
  say('the green +$ over the base adds up to the money', Math.abs(said - w.money) < 0.05 * w.money, `floats say +$${said} (${p.floats.slice(0, 3).map((f) => f.text)}...), the purse has $${w.money.toFixed(0)}`);
}

// 3: "cargo is full"
{
  const r = [{ c: 'always', a: 'MINE' }], p = page(r), w = G.createWorld(1);
  w.nextWave = 1e9; p.at(w);
  let first = null;
  while (w.t < 60 && !first) { step(w, r); const x = p.offer(); if (x && x.a === 'SELL') first = { cargo: w.drone.cargo, why: x.why, act: w.drone.act }; }
  say('"cargo is full" is said when it is full', !!first && first.cargo >= G.CAP - 0.1, `said at ${first?.cargo.toFixed(1)}/${G.CAP} while the drone is still on ${first?.act}: "${first?.why}"`);
}
console.log(bad, 'failed');
