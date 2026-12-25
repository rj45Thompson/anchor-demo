// Default buttons (nothing changed in Options). What the game SAYS a key or phone button does, against what the shipped readPlayer() + core do with it.
import {loadSuds, check, done, pad, press} from './suds.mjs';
const classic = process.argv[2] === 'classic';   // control: the old layout, which the texts were written for
const P = await loadSuds({store: {'suds.introSeen': '1', ...(classic ? {'suds.layout': 'classic'} : {})}}); await P.frame(16, 3);
P.$('#start').click(); await P.frame(16, 2);
P.$('#options').click(); P.$('#how').click(); await P.frame(16, 2);
const rows = P.$('.keytable').children.filter((c) => c.tagName !== '#TEXT').slice(3).map((c) => c.textContent); const said = {}; for (let i = 0; i + 2 < rows.length; i += 3) said[rows[i]] = rows[i + 1];
console.log('Options > Controls says, player 1:', JSON.stringify(said));
__suds.start('story', 'mags'); await P.frame(16, 5);
const g = __suds.g, me = () => g.players[0]; g.fighters = [me()]; g.spawnT = 1e9; g.lock = null;
const did = async (on, off) => { Object.assign(me(), {state: 'idle', t: 0, move: null, hold: null, held: null, buffer: null, landT: 0, x: 20, y: 0, vy: 0, takeoff: 0, comboT: 0, combo: 0, hp: 120, prev: {}}); g.hitstop = 0; g.objects = [{id: 9999, kind: 'pipe', x: 20.3, z: me().z, hp: 8}]; g.spawnT = 1e9; on(); await P.frame(17, 2); const r = me().hold ? 'grab' : me().state === 'attack' ? me().move : me().state; off(); await P.frame(17, 80); return r; };
const code = {Space: 'Space'}, want = {Punch: ['jab', 'cross', 'upper'], Kick: ['kick', 'front', 'heavykick'], Block: ['block'], Jump: ['jump'], Grab: ['grab'], Special: ['spin'], Hook: ['hook'], 'Hard kick': ['kick'], Uppercut: ['upper'], 'Heavy kick': ['heavykick']};
for (const [what, ok] of Object.entries(want)) { const k = code[said[what]] || 'Key' + said[what]; const r = await did(() => P.key(k), () => P.key(k, false)); check(ok.includes(r), `keyboard: the page says ${what} is ${said[what]}; pressing ${said[what]} gives: ${r}`); }
// the help line at the bottom of the first street, player's words
const help = {hit: ['jab'], block: ['block'], grab: ['grab'], special: ['spin']};
for (const [step, , text] of __m.STEPS) if (help[step]) { const k = 'Key' + text[0]; const r = await did(() => P.key(k), () => P.key(k, false)); check(help[step].includes(r) || step === 'hit' && ['front', 'jab'].includes(r), `help line "${text}": gives ${r}`); }
// phones as pads: names printed on the phone buttons (main.js showPhones labels), read as standard pad buttons 0..5
const src = (await import('node:fs')).readFileSync(new URL('file:///' + (process.env.SUDS_AD || 'D:/code/_suds_fix') + '/brawler/main.js'), 'utf8'), labels = Function('return ' + src.match(/labels: (\{b0[^}]*\})/)[1])();
__m.phones = {pads: new Map()}; const ph = pad(0, {seat: 0}); globalThis.pads = [ph];
for (const [b, name] of Object.entries(labels)) { const n = +b.slice(1), r = await did(() => press(ph, n), () => press(ph, n, false)); check(want[name].includes(r), `phone button marked "${name}" gives: ${r}`); }
done();
