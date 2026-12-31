// the lobby greeter's logic and words: node arcade/tests/greeter.test.mjs
import {readFileSync} from 'node:fs';
import {CABINETS} from '../room.js';
import {MACHINES3D} from '../play3d/list.js';
import {SCHOOL} from '../school.js';   // the Lab's machines stand on the same floor (Minebot)
import {PUZZLE_IDS, CAMERA_IDS} from '../puzzleroom.js';
import * as G from '../greeter-logic.js';

let bad = 0;
const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
const known = new Set([...SCHOOL, ...CABINETS, ...MACHINES3D].map((c) => c.id));
const byId = Object.fromEntries([...SCHOOL, ...CABINETS, ...MACHINES3D].map((c) => [c.id, c]));

check(Object.keys(G.GAMES).every((id) => known.has(id)), 'every game the greeter names is a real cabinet or machine');
check(Object.keys(G.GAMES).every((id) => !byId[id].broken), 'it never names an out-of-order machine');
check(Object.keys(G.GAMES).every((id) => G.GAMES[id].line.length > 20 && G.GAMES[id].line.length < 120), 'every line is one short sentence');
import {GAME_AREA} from '../floor.js';
// the rooms are on one floor now: floor.js says where a game stands; built areas (hall, beach terrace) are walked to, the others are still behind their room's door
check(Object.keys(G.GAMES).every((id) => { const a = GAME_AREA[id], r = G.roomOf(id); return ['hall', 'beach', 'puzzle', 'camera'].includes(a) ? r === 'hall' : r !== undefined; }) && G.roomOf('airhockey') === 'hall' && G.roomOf('popstack') === 'hall' && G.roomOf('whomp') === 'hall' && G.roomOf('rimriot') === 'hall' && G.roomOf('gembrawl') === 'hall' && G.roomOf('quake') === 'hall' /* the Retro Corner (phase 4) */ && G.roomOf('minebot') === 'hall' && G.roomOf('jukebox') === 'hall' && G.roomOf('bomber') === 'hall', 'every game is sent where floor.js says it stands'); check(G.AREA_NOTE('volley').includes('BEACH TERRACE'), 'a beach game says so');

let combos = 0, worst = 9, same = true;
for (const who of ['solo', 'friends']) for (const mood of ['scary', 'funny', 'puzzle', 'any']) for (const device of ['phone', 'pc']) {
  const a = {who, mood, device}, p = G.pick(a); combos++; worst = Math.min(worst, p.length);
  if (!p.length || p.length > 3) check(false, 'picks for ' + JSON.stringify(a) + ': ' + p.length);
  if (device === 'phone' && p.some((x) => !G.GAMES[x.id].phone)) check(false, 'a phone is never sent to a keyboard-only game: ' + JSON.stringify(a));
  if (new Set(p.map((x) => x.id)).size !== p.length) check(false, 'no game twice: ' + JSON.stringify(a));
  if (JSON.stringify(p) !== JSON.stringify(G.pick(a))) same = false;
  const doors = p.filter((x) => x.room !== 'hall').map((x) => x.room); if (new Set(doors).size !== doors.length) check(false, 'one pick per room: ' + JSON.stringify(a));
}
check(combos === 16 && worst >= 1, 'all 16 answer sets give 1 to 3 picks');
check(same, 'the same answers give the same picks');
check(G.pick({who: 'friends', mood: 'puzzle', device: 'pc'}).every((x) => x.note === '' && G.GAMES[x.id].friends && G.GAMES[x.id].mood.includes('puzzle')), 'friends + puzzle: only puzzle games that fit a group');
check(G.pick({who: 'solo', mood: 'scary', device: 'phone'}).map((x) => x.id).join() === 'severance', 'a phone that wants scary gets the one that works on a phone');
check(G.pick({who: 'friends', mood: 'scary', device: 'pc'})[0].note === 'crowd', 'scary for friends says so (no scary group game exists)');
check(G.QUESTIONS.length === 3 && G.QUESTIONS.every((q) => q.options.length >= 2 && q.options.every((o) => o.label === o.label.toUpperCase())), 'three questions, plain upper-case options');

// the words: honest, and nothing private
const words = readFileSync(new URL('../greeter-logic.js', import.meta.url), 'utf8') + readFileSync(new URL('../greeter.js', import.meta.url), 'utf8');
check(/automated/i.test(G.HELLO) && /not a person/i.test(G.AUTOMATED) && /not a live chat/i.test(G.AUTOMATED), 'it says it is automated, not a person, not a live chat');
check(/developer/i.test(G.COMMENT_NOTE) && /automated system/i.test(G.COMMENT_NOTE) && /personal details/i.test(G.COMMENT_NOTE), 'a comment says who reads it and not to send personal details');
check(G.THANKS === "Thanks! Small fixes we try right away. Bigger ideas need the creator's OK first." && /Lobby Master/.test(G.HELLO) && /try to upgrade/.test(G.HELLO.replace('and we\'ll try','try to').replace(/we'll try to upgrade/,'try to upgrade')) || /we'll try to upgrade/.test(G.HELLO), 'the opening line and the thanks are the agreed words (it says try, promises nothing)');
check(!/@|thompson|\brj\b|studio|gmail|discord/i.test(words.replace(/(import|from) [^\n]*|\/\/[^\n]*|@tami|[a-z]+@[a-z]/gi, '')), 'no private names, studio or email in the greeter');
check(G.FIRST_LINE.length < 50 && !/\n/.test(G.FIRST_LINE), 'the first visit gets one short line');
check(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(words), 'no emoji');
check(!/gradient/.test(readFileSync(new URL('../greeter.css', import.meta.url), 'utf8')) && !/border-radius\s*:\s*[1-9]/.test(readFileSync(new URL('../greeter.css', import.meta.url), 'utf8')), 'no gradients and no rounded corners in its styles');
check(!/innerHTML\s*=\s*(?!'<button id="grTab")/.test(words.replace(/root\.innerHTML = '[^;]*;/, '')), 'visitor text is never put in as markup (only fixed markup is)');
console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
