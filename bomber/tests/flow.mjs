// Menus and rounds without a browser: the shipped game flow of main.js on a stub page (page.mjs). node flow.mjs
import { page, say } from './page.mjs';
console.log('-- stars and Lights out');
{
// Solo, 3 CPUs, first to 3, Lights out. Rounds are ended by the rules (rivals knocked out), then the shipped code runs on.
const p = page({ store: { 'bakudan.match': JSON.stringify({ map: 0, rules: 'ffa', target: 3, cpu: 'easy', lights: 'out', rivals: '3' }), 'bakudan.seen': '1' } });
p.X.start({ couch: false, online: false });
say(p.X.g.dark === true, `Lights out was picked; the round's lights-out flag = ${p.X.g.dark}`);
const winBy = (seat) => { p.run(2.5); p.X.g.players.forEach((q, i) => { q.alive = i === seat; }); p.run(0.2); };
winBy(1);   // Kitsune (CPU) takes round 1
const cups = (html) => [...html.matchAll(/<b>(\w+)<\/b><span class="cups">(.*?)<\/span>/g)].map((m) => m[1] + ':' + (m[2].match(/class="on"/g) || []).length).join(' ');
say(cups(p.$('board').innerHTML) === 'Tanuki:0 Kitsune:1 Neko:0 Usagi:0', 'control, after round 1: standings ' + cups(p.$('board').innerHTML));
p.run(4.6); const r2 = p.X.g; say(r2.players[1].wins === 1, `round 2 running: Kitsune's stars on the player card = ${r2.players[1].wins}, wins really held = ${p.X.wins.join(',')}`);
winBy(0);
say(cups(p.$('board').innerHTML) === 'Tanuki:1 Kitsune:1 Neko:0 Usagi:0', `after round 2 (you win): standings show ${cups(p.$('board').innerHTML)}; wins really held = ${p.X.wins.join(',')}`);
p.run(4.6); winBy(1); p.run(4.6); winBy(0);   // 2-2
const b = p.$('board').innerHTML; say(/Match point: Tanuki & Kitsune/.test(b), `at 2-2 the standings say "${(b.match(/<p.*?>(.*?)<\/p>/) || [])[1]}" with ${cups(b)}; wins really held = ${p.X.wins.join(',')}`);
}
console.log('-- CPU rivals: None');
{
for (const [rivals, name] of [['0', 'CPU rivals: None (clear the crates)'], ['1', 'control, CPU rivals: 1']]) {
  const p = page({ store: { 'bakudan.match': JSON.stringify({ map: 0, rules: 'ffa', target: 1, cpu: 'easy', rivals }), 'bakudan.seen': '1' } });
  p.X.start({ couch: false, online: false });
  let t = 0; while (p.X.g.winner === null && t < 5) { p.run(0.1); t += 0.1; }
  const crates = p.X.g.grid.flat().filter((c) => c === 2).length, h = (p.menu.innerHTML.match(/<h2[^>]*>(.*?)<\/h2>/) || [])[1];
  say(p.X.g.winner === null, `${name}: nobody touches a key; after ${t.toFixed(1)} s winner = ${p.X.g.winner}, crates still standing = ${crates}, screen: ${h || '(playing)'}`);
}
}
console.log('-- BACK on the champion screen');
{
const go = () => { const p = page({ store: { 'bakudan.match': JSON.stringify({ map: 0, rules: 'ffa', target: 1, cpu: 'easy', rivals: '3' }), 'bakudan.seen': '1' } });
  p.X.start({ couch: false, online: false }); p.run(2.5); p.X.g.players.forEach((q, i) => { q.alive = i === 0; }); p.run(0.5); return p; };
const has = (p) => /id="cAgain"/.test(p.menu.innerHTML);
let p = go(); p.run(20); say(has(p), 'control: champion screen, wait 20 s: Rematch and Menu buttons on screen = ' + has(p));
p = go(); p.docClick('fsBack'); say(/LEAVE THE MATCH/.test(p.menu.innerHTML), 'control: BACK asks "Leave the match?"'); p.$('xStay').click(); p.run(60);
const g0 = p.X.g; p.key('keydown', 'Escape'); p.key('keyup', 'Escape'); p.key('keydown', 'Enter'); p.key('keyup', 'Enter'); p.run(5);
say(has(p) || p.X.g !== g0, `champion screen, BACK, "Keep playing": 60 s later the menu holds "${p.menu.innerHTML}", new round started = ${p.X.g !== g0}, Esc opens = "${p.menu.innerHTML}"`);
// control: the same during a round
p = page({ store: { 'bakudan.seen': '1' } }); p.X.start({ couch: false, online: false }); p.run(2); p.docClick('fsBack'); const t0 = p.X.g.t; p.$('xStay').click(); p.run(1); say(p.X.g.t > t0 + 0.5, 'control: BACK then "Keep playing" in the middle of a round: play goes on');
}
console.log('-- still tapping the bomb when the champion screen opens');
{
for (const press of [false, true]) { const pad = { axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
  const p = page({ pads: [pad], store: { 'bakudan.match': JSON.stringify({ map: 0, rules: 'ffa', target: 1, cpu: 'easy', rivals: '3' }), 'bakudan.seen': '1' } }); p.X.start({ couch: false, online: false }); p.run(2.5);
  p.X.g.players.forEach((q, i) => { q.alive = i === 0; }); const g = p.X.g; let shown = 0; p.run(3, 60, (i) => { pad.buttons[0].pressed = press && i % 18 < 6; if (/id="cAgain"/.test(p.menu.innerHTML) && p.X.g === g) shown += 1 / 60; });
  say(shown > 1, `${press ? 'player still tapping A (bomb) 3 times a second' : 'control, no button pressed'}: champion screen stayed ${shown.toFixed(2)} s, wins now ${p.X.wins.join(',')}, a new tournament started by itself = ${p.X.g !== g}`); }
}
console.log('-- resume with the bomb button');
{
for (const how of ['A on Resume', 'Start']) { const pad = { axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
  const p = page({ pads: [pad], store: { 'bakudan.seen': '1' } }); p.X.start({ couch: false, online: false }); p.run(2);
  const tap = (i) => { pad.buttons[i].pressed = true; p.run(0.12); pad.buttons[i].pressed = false; p.run(0.2); };
  tap(9); const was = p.X.paused, n0 = p.X.g.bombs.filter((b) => b.owner === 0).length; tap(how === 'Start' ? 9 : 0);
  const n = p.X.g.bombs.filter((b) => b.owner === 0).length; say(was && !p.X.paused && n === n0, `paused with a pad = ${was}, un-paused by ${how}: my bombs on the floor ${n0} -> ${n}`); }
}
